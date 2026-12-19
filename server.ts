/**
 * PROTOTYPE ONLY. In production, move this call to a secure server-side API.
 * Never expose provider keys in the browser.
 *
 * Note: This Express server keeps GEMINI_API_KEY strictly on the server side
 * (never sent to the browser). Before any real clinical or production use,
 * add full server-side authentication, rate limiting, audit logging, encrypted
 * storage, clinician review workflows, and regulatory review.
 */

import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_NAME = 'gemini-helium';
const ALLOWED_MIME_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/png']);
const MAX_BASE64_LENGTH = Math.ceil((10 * 1024 * 1024 * 4) / 3) + 1024;

const EMERGENCY_WARNING =
  'If you have severe or sudden symptoms such as chest pain, difficulty breathing, fainting, or confusion, seek emergency care immediately. Do not wait for this tool.';

function getApiKey(): string | null {
  const key = (process.env.GEMINI_API_KEY || '').trim();
  if (!key || key === 'MY_GEMINI_API_KEY') return null;
  return key;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = getApiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function isNonEmptyString(val: unknown): val is string {
  return typeof val === 'string' && val.trim().length > 0;
}

function asNullableString(val: unknown): string | null {
  if (val === null || val === undefined) return null;
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  return trimmed.length === 0 ? null : trimmed;
}

function asConfidence(val: unknown): 'high' | 'medium' | 'low' {
  if (val === 'high' || val === 'medium' || val === 'low') return val;
  return 'low';
}

function parseStrictJsonObject(raw: string | undefined): Record<string, unknown> {
  if (!raw || !raw.trim()) {
    throw new Error('The AI service returned an empty response. Please try again.');
  }
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error(
      'The AI service returned malformed data instead of valid JSON. Please try again.',
    );
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('The AI service returned an unexpected format. Please try again.');
  }
  return parsed as Record<string, unknown>;
}

function buildMockBloodExtractionServer() {
  return {
    document_type: 'Comprehensive Blood Panel',
    report_date: '2026-12-10',
    lab_name: 'Harborview Clinical Laboratory',
    patient_name: 'Jordan Rivera',
    items: [
      {
        id: 'b-1',
        test_name: 'Hemoglobin',
        value: '13.8',
        unit: 'g/dL',
        reference_range: '12.0 - 16.0',
        page: 1,
        confidence: 'high',
      },
      {
        id: 'b-2',
        test_name: 'White Blood Cell Count (WBC)',
        value: '6.4',
        unit: 'x10^3/uL',
        reference_range: '4.5 - 11.0',
        page: 1,
        confidence: 'high',
      },
      {
        id: 'b-3',
        test_name: 'Fasting Glucose',
        value: '104',
        unit: 'mg/dL',
        reference_range: '70 - 99',
        page: 1,
        confidence: 'high',
      },
      {
        id: 'b-4',
        test_name: 'LDL Cholesterol',
        value: '126',
        unit: 'mg/dL',
        reference_range: '0 - 99',
        page: 2,
        confidence: 'medium',
      },
      {
        id: 'b-5',
        test_name: 'Vitamin D, 25-Hydroxy',
        value: '28',
        unit: null,
        reference_range: null,
        page: 2,
        confidence: 'low',
      },
      {
        id: 'b-6',
        test_name: 'TSH (Thyroid-Stimulating Hormone)',
        value: '2.1',
        unit: 'mIU/L',
        reference_range: '0.4 - 4.0',
        page: 2,
        confidence: 'high',
      },
    ],
    unreadable_sections: [
      'Lower-right corner of page 2 (sample collection timestamp) was slightly smudged.',
    ],
  };
}

function buildMockImagingExtractionServer(modality: 'xray' | 'ecg', noWrittenText: boolean) {
  if (modality === 'ecg') {
    return {
      doc_type: '12-Lead Electrocardiogram Printout (Text Only)',
      report_date: '2026-12-12',
      facility: 'Northside Heart & Wellness Clinic',
      device_name: 'CardioTrace Series 400',
      patient_name: 'Jordan Rivera',
      printed_measurements: [
        {
          id: 'e-1',
          name: 'Ventricular Rate (Heart Rate)',
          value: '72',
          unit: 'bpm',
          reference_range: '60 - 100',
          confidence: 'high',
        },
        {
          id: 'e-2',
          name: 'PR Interval',
          value: '164',
          unit: 'ms',
          reference_range: '120 - 200',
          confidence: 'high',
        },
        {
          id: 'e-3',
          name: 'QRS Duration',
          value: '92',
          unit: 'ms',
          reference_range: '70 - 110',
          confidence: 'medium',
        },
        {
          id: 'e-4',
          name: 'QT / QTc Interval',
          value: '418',
          unit: 'ms',
          reference_range: null,
          confidence: 'low',
        },
      ],
      report_text_sections: noWrittenText
        ? []
        : [
            {
              id: 'es-1',
              heading: 'Printed Summary Line',
              text: 'Regular rhythm recorded at rest. Intervals printed in the header above.',
            },
            {
              id: 'es-2',
              heading: 'Sign-Off Note',
              text: 'Printed readout awaits review alongside the patient’s clinical history by the ordering physician.',
            },
          ],
      unreadable_sections: ['QTc formula notation in top margin was partially cropped.'],
    };
  }

  return {
    doc_type: 'Chest Radiograph Written Report',
    report_date: '2026-12-11',
    facility: 'Bayfront Imaging Center',
    device_name: 'Radiology Text System',
    patient_name: 'Jordan Rivera',
    printed_measurements: [
      {
        id: 'x-1',
        name: 'Cardiothoracic Ratio (printed text)',
        value: '0.46',
        unit: 'ratio',
        reference_range: null,
        confidence: 'medium',
      },
    ],
    report_text_sections: noWrittenText
      ? []
      : [
          {
            id: 'xs-1',
            heading: 'Findings',
            text: 'Two views (frontal and lateral) are documented. The written report describes the visible bony structures and soft tissue outlines without printed measurement deviations.',
          },
          {
            id: 'xs-2',
            heading: 'Impression',
            text: 'Written text notes clinical correlation is recommended by the referring healthcare provider.',
          },
        ],
    unreadable_sections: [],
  };
}

const BLOOD_EXTRACTION_SCHEMA = {
  type: 'object',
  properties: {
    document_type: { type: ['string', 'null'] },
    report_date: { type: ['string', 'null'] },
    lab_name: { type: ['string', 'null'] },
    patient_name: { type: ['string', 'null'] },
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          test_name: { type: ['string', 'null'] },
          value: { type: ['string', 'null'] },
          unit: { type: ['string', 'null'] },
          reference_range: { type: ['string', 'null'] },
          page: { type: 'integer' },
          confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
        },
        required: ['test_name', 'value', 'unit', 'reference_range', 'page', 'confidence'],
      },
    },
    unreadable_sections: {
      type: 'array',
      items: { type: 'string' },
    },
  },
  required: ['document_type', 'report_date', 'lab_name', 'items', 'unreadable_sections'],
};

const IMAGING_EXTRACTION_SCHEMA = {
  type: 'object',
  properties: {
    doc_type: { type: ['string', 'null'] },
    report_date: { type: ['string', 'null'] },
    facility: { type: ['string', 'null'] },
    device_name: { type: ['string', 'null'] },
    patient_name: { type: ['string', 'null'] },
    printed_measurements: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: ['string', 'null'] },
          value: { type: ['string', 'null'] },
          unit: { type: ['string', 'null'] },
          reference_range: { type: ['string', 'null'] },
          confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
        },
        required: ['name', 'value', 'unit', 'reference_range', 'confidence'],
      },
    },
    report_text_sections: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          heading: { type: ['string', 'null'] },
          text: { type: 'string' },
        },
        required: ['heading', 'text'],
      },
    },
    unreadable_sections: {
      type: 'array',
      items: { type: 'string' },
    },
  },
  required: [
    'doc_type',
    'report_date',
    'facility',
    'printed_measurements',
    'report_text_sections',
    'unreadable_sections',
  ],
};

const BLOOD_EXPLANATION_SCHEMA = {
  type: 'object',
  properties: {
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          test_name: { type: 'string' },
          plain_meaning: { type: 'string' },
          status_vs_report_range: { type: 'string' },
          context_note: { type: 'string' },
        },
        required: ['test_name', 'plain_meaning', 'status_vs_report_range', 'context_note'],
      },
    },
    questions_for_doctor: {
      type: 'array',
      items: { type: 'string' },
    },
    emergency_note: { type: 'string' },
  },
  required: ['items', 'questions_for_doctor', 'emergency_note'],
};

const IMAGING_EXPLANATION_SCHEMA = {
  type: 'object',
  properties: {
    measurements: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          plain_meaning: { type: 'string' },
          status_vs_report_range: { type: 'string' },
          context_note: { type: 'string' },
        },
        required: ['name', 'plain_meaning', 'status_vs_report_range', 'context_note'],
      },
    },
    text_explanations: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          heading: { type: 'string' },
          plain_explanation: { type: 'string' },
        },
        required: ['heading', 'plain_explanation'],
      },
    },
    questions_for_doctor: {
      type: 'array',
      items: { type: 'string' },
    },
    emergency_note: { type: 'string' },
  },
  required: ['measurements', 'text_explanations', 'questions_for_doctor', 'emergency_note'],
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '16mb' }));

  app.get('/api/config', (_req, res) => {
    const rawUrl = (
      process.env.VITE_SUPABASE_URL ||
      process.env.SUPABASE_URL ||
      (process.env.SUPABASE_PROJECT_ID
        ? `https://${process.env.SUPABASE_PROJECT_ID.trim()}.supabase.co`
        : '')
    ).trim();
    const rawKey = (
      process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
      process.env.SUPABASE_PUBLISHABLE_KEY ||
      process.env.VITE_SUPABASE_ANON_KEY ||
      ''
    ).trim();
    const isSafePublicKey = rawKey.length > 0 && !rawKey.startsWith('sb_secret_');
    const supabaseEnabled = rawUrl.startsWith('https://') && isSafePublicKey;

    res.json({
      mockMode: getApiKey() === null,
      supabase: {
        enabled: supabaseEnabled,
        url: supabaseEnabled ? rawUrl : null,
        publishableKey: supabaseEnabled ? rawKey : null,
      },
    });
  });

  app.post('/api/analyze/extract', async (req, res) => {
    try {
      const { modality, mimeType, base64Data, mockSampleVariant } = req.body ?? {};
      if (modality !== 'blood' && modality !== 'xray' && modality !== 'ecg') {
        res.status(400).json({ error: 'Unsupported report modality.' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        if (modality === 'blood') {
          res.json({ isMock: true, bloodExtraction: buildMockBloodExtractionServer() });
          return;
        }
        res.json({
          isMock: true,
          imagingExtraction: buildMockImagingExtractionServer(
            modality,
            mockSampleVariant === 'no_written_text',
          ),
        });
        return;
      }

      if (!ALLOWED_MIME_TYPES.has(mimeType)) {
        res.status(400).json({ error: 'Only PDF, JPG, and PNG files are supported.' });
        return;
      }
      if (typeof base64Data !== 'string' || base64Data.length === 0) {
        res.status(400).json({ error: 'Missing file content.' });
        return;
      }
      if (base64Data.length > MAX_BASE64_LENGTH) {
        res.status(413).json({ error: 'File exceeds the 10 MB maximum size limit.' });
        return;
      }

      const contentBlock =
        mimeType === 'application/pdf'
          ? { type: 'document' as const, mime_type: mimeType, data: base64Data }
          : { type: 'image' as const, mime_type: mimeType, data: base64Data };

      if (modality === 'blood') {
        const prompt = [
          'Extract printed blood laboratory report fields strictly matching the JSON schema.',
          'Rules:',
          '- Extract ONLY what is visibly present on the document.',
          '- Use null for anything missing or unreadable.',
          '- Never infer, calculate, convert, or invent values, units, or reference ranges.',
          '- Never add tests that are not printed.',
          '- Set confidence to "low" whenever text is blurry, cropped, or ambiguous.',
          '- Record the 1-indexed page number for every item.',
          '- List any smudged, cropped, or unreadable areas in unreadable_sections.',
          '- If a patient name is visible, return it in patient_name so the UI can mask it; otherwise null.',
        ].join('\n');

        const interaction = await ai.interactions.create({
          model: MODEL_NAME,
          input: [contentBlock, { type: 'text', text: prompt }],
          store: false,
          generation_config: { thinking_level: 'low' },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: BLOOD_EXTRACTION_SCHEMA,
          },
        });

        const parsed = parseStrictJsonObject(interaction.output_text);
        if (!Array.isArray(parsed.items)) {
          throw new Error('Extraction response did not contain a valid items list.');
        }

        const bloodExtraction = {
          document_type: asNullableString(parsed.document_type),
          report_date: asNullableString(parsed.report_date),
          lab_name: asNullableString(parsed.lab_name),
          patient_name: asNullableString(parsed.patient_name),
          items: parsed.items.map((item, idx) => {
            const row = (item ?? {}) as Record<string, unknown>;
            const rawPage = Number(row.page);
            return {
              id: `b-${Date.now()}-${idx}`,
              test_name: asNullableString(row.test_name),
              value: asNullableString(row.value),
              unit: asNullableString(row.unit),
              reference_range: asNullableString(row.reference_range),
              page: Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1,
              confidence: asConfidence(row.confidence),
            };
          }),
          unreadable_sections: Array.isArray(parsed.unreadable_sections)
            ? parsed.unreadable_sections.filter(isNonEmptyString)
            : [],
        };

        res.json({ isMock: false, bloodExtraction });
        return;
      }

      // X-ray or ECG — printed text ONLY
      const prompt = [
        `This is a ${modality === 'ecg' ? 'ECG' : 'X-ray'} document upload in PRINTED REPORT TEXT mode.`,
        'Extract ONLY printed text visibly present on the document strictly matching the JSON schema.',
        'Critical rules:',
        '- NEVER read or interpret the X-ray picture or ECG waveform for findings.',
        '- NEVER derive, estimate, or measure any value from the image or tracing.',
        '- Extract date, facility name, device/machine name if printed, and patient name (for masking).',
        '- Extract ONLY printed measurements (e.g., heart rate, PR, QRS, QT, QTc) with printed value, unit, and printed reference range.',
        '- Extract written report text sections verbatim (e.g., Findings, Impression, Interpretation, Sign-off).',
        '- Use null for anything not printed. Never invent values, units, or ranges.',
        '- If a value is blurry or ambiguous, set confidence to "low".',
        '- If no written report text exists, return an empty report_text_sections array.',
      ].join('\n');

      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        input: [contentBlock, { type: 'text', text: prompt }],
        store: false,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: IMAGING_EXTRACTION_SCHEMA,
        },
      });

      const parsed = parseStrictJsonObject(interaction.output_text);
      const rawMeasurements = Array.isArray(parsed.printed_measurements)
        ? parsed.printed_measurements
        : [];
      const rawSections = Array.isArray(parsed.report_text_sections)
        ? parsed.report_text_sections
        : [];

      const imagingExtraction = {
        doc_type: asNullableString(parsed.doc_type),
        report_date: asNullableString(parsed.report_date),
        facility: asNullableString(parsed.facility),
        device_name: asNullableString(parsed.device_name),
        patient_name: asNullableString(parsed.patient_name),
        printed_measurements: rawMeasurements.map((m, idx) => {
          const row = (m ?? {}) as Record<string, unknown>;
          return {
            id: `${modality[0]}-${Date.now()}-${idx}`,
            name: asNullableString(row.name),
            value: asNullableString(row.value),
            unit: asNullableString(row.unit),
            reference_range: asNullableString(row.reference_range),
            confidence: asConfidence(row.confidence),
          };
        }),
        report_text_sections: rawSections
          .map((s, idx) => {
            const sec = (s ?? {}) as Record<string, unknown>;
            const text = asNullableString(sec.text);
            if (!text) return null;
            return {
              id: `sec-${Date.now()}-${idx}`,
              heading: asNullableString(sec.heading),
              text,
            };
          })
          .filter((x): x is { id: string; heading: string | null; text: string } => x !== null),
        unreadable_sections: Array.isArray(parsed.unreadable_sections)
          ? parsed.unreadable_sections.filter(isNonEmptyString)
          : [],
      };

      res.json({ isMock: false, imagingExtraction });
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : 'An unexpected error occurred while reading the document.';
      res.status(502).json({ error: msg });
    }
  });

  app.post('/api/analyze/explain', async (req, res) => {
    try {
      const { modality, bloodExtraction, imagingExtraction } = req.body ?? {};
      const ai = getGeminiClient();
      if (!ai) {
        res.status(400).json({
          error:
            'No GEMINI_API_KEY is configured on the server. Restart the workflow in demo mode.',
        });
        return;
      }

      if (modality === 'blood') {
        if (!bloodExtraction || !Array.isArray(bloodExtraction.items)) {
          res.status(400).json({ error: 'Confirmed blood report items are required.' });
          return;
        }

        const systemInstruction = [
          'You are a careful patient education writer explaining user-confirmed medical lab report entries.',
          'Write at about a 9th-grade reading level and explain medical terms plainly.',
          'STRICT SAFETY RULES:',
          '- Do NOT diagnose or name a disease.',
          '- Do NOT reassure the user that a serious condition is absent.',
          '- Do NOT recommend starting, stopping, or changing any medicine, supplement, or dose.',
          '- Compare a value ONLY against the reference_range provided in the JSON input. Never use any universal range not in the report.',
          '- If reference_range is null or missing, set status_vs_report_range strictly to "Cannot determine from this report."',
          '- Remind the reader that results should be discussed with a qualified clinician.',
          '- Provide 3 to 5 neutral questions_for_doctor based only on these verified results.',
          `- Set emergency_note verbatim to: "${EMERGENCY_WARNING}"`,
        ].join('\n');

        const confirmedPayload = JSON.stringify({
          document_type: bloodExtraction.document_type ?? null,
          report_date: bloodExtraction.report_date ?? null,
          lab_name: bloodExtraction.lab_name ?? null,
          items: bloodExtraction.items.map((item: Record<string, unknown>) => ({
            test_name: item.test_name ?? null,
            value: item.value ?? null,
            unit: item.unit ?? null,
            reference_range: item.reference_range ?? null,
            page: item.page ?? 1,
          })),
        });

        const interaction = await ai.interactions.create({
          model: MODEL_NAME,
          system_instruction: systemInstruction,
          input: `Explain only these confirmed lab results:\n${confirmedPayload}`,
          store: false,
          generation_config: { thinking_level: 'low' },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: BLOOD_EXPLANATION_SCHEMA,
          },
        });

        const parsed = parseStrictJsonObject(interaction.output_text);
        if (!Array.isArray(parsed.items)) {
          throw new Error('Explanation response did not contain a valid items list.');
        }

        res.json({
          bloodExplanation: {
            items: parsed.items.map((row) => {
              const r = (row ?? {}) as Record<string, unknown>;
              return {
                test_name: asNullableString(r.test_name) ?? 'Unnamed test',
                plain_meaning: asNullableString(r.plain_meaning) ?? '',
                status_vs_report_range:
                  asNullableString(r.status_vs_report_range) ??
                  'Cannot determine from this report.',
                context_note: asNullableString(r.context_note) ?? '',
              };
            }),
            questions_for_doctor: Array.isArray(parsed.questions_for_doctor)
              ? parsed.questions_for_doctor.filter(isNonEmptyString).slice(0, 5)
              : [],
            emergency_note: EMERGENCY_WARNING,
          },
        });
        return;
      }

      if (modality === 'xray' || modality === 'ecg') {
        if (!imagingExtraction || !Array.isArray(imagingExtraction.printed_measurements)) {
          res.status(400).json({ error: 'Confirmed printed report fields are required.' });
          return;
        }

        const hasWrittenText =
          Array.isArray(imagingExtraction.report_text_sections) &&
          imagingExtraction.report_text_sections.length > 0;

        const systemInstruction = [
          'You are a careful patient education writer explaining ONLY the printed text confirmed by the user from an X-ray or ECG report.',
          'Write at about a 9th-grade reading level.',
          'STRICT SAFETY RULES:',
          '- Explain each printed measurement in simple words and compare only against its printed reference_range (if null, state "Cannot determine from this report.").',
          '- Explain each written report sentence in simpler words while staying close to the report wording.',
          '- Do NOT add findings that are not in the written text.',
          '- Do NOT say whether the image or waveform looks normal or abnormal.',
          '- Do NOT name a disease or state that a condition is absent.',
          '- Do NOT recommend medicines or dose changes.',
          '- Provide 3 to 5 questions_for_doctor based only on the printed text.',
          `- Set emergency_note verbatim to: "${EMERGENCY_WARNING}"`,
        ].join('\n');

        const confirmedPayload = JSON.stringify({
          doc_type: imagingExtraction.doc_type ?? null,
          report_date: imagingExtraction.report_date ?? null,
          facility: imagingExtraction.facility ?? null,
          printed_measurements: imagingExtraction.printed_measurements.map(
            (m: Record<string, unknown>) => ({
              name: m.name ?? null,
              value: m.value ?? null,
              unit: m.unit ?? null,
              reference_range: m.reference_range ?? null,
            }),
          ),
          report_text_sections: hasWrittenText
            ? imagingExtraction.report_text_sections.map((s: Record<string, unknown>) => ({
                heading: s.heading ?? null,
                text: s.text ?? '',
              }))
            : [],
        });

        const interaction = await ai.interactions.create({
          model: MODEL_NAME,
          system_instruction: systemInstruction,
          input: `Explain only these confirmed printed fields:\n${confirmedPayload}`,
          store: false,
          generation_config: { thinking_level: 'low' },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: IMAGING_EXPLANATION_SCHEMA,
          },
        });

        const parsed = parseStrictJsonObject(interaction.output_text);
        res.json({
          imagingExplanation: {
            measurements: Array.isArray(parsed.measurements)
              ? parsed.measurements.map((row) => {
                  const r = (row ?? {}) as Record<string, unknown>;
                  return {
                    name: asNullableString(r.name) ?? 'Unnamed measurement',
                    plain_meaning: asNullableString(r.plain_meaning) ?? '',
                    status_vs_report_range:
                      asNullableString(r.status_vs_report_range) ??
                      'Cannot determine from this report.',
                    context_note: asNullableString(r.context_note) ?? '',
                  };
                })
              : [],
            text_explanations:
              hasWrittenText && Array.isArray(parsed.text_explanations)
                ? parsed.text_explanations.map((row) => {
                    const r = (row ?? {}) as Record<string, unknown>;
                    return {
                      heading: asNullableString(r.heading) ?? 'Written Report Section',
                      plain_explanation: asNullableString(r.plain_explanation) ?? '',
                    };
                  })
                : [],
            questions_for_doctor: Array.isArray(parsed.questions_for_doctor)
              ? parsed.questions_for_doctor.filter(isNonEmptyString).slice(0, 5)
              : [],
            emergency_note: EMERGENCY_WARNING,
            no_written_text: !hasWrittenText,
          },
        });
        return;
      }

      res.status(400).json({ error: 'Unsupported report modality.' });
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : 'An unexpected error occurred while generating explanations.';
      res.status(502).json({ error: msg });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    const mode = getApiKey() ? 'Live Gemini API (gemini-helium)' : 'Mock Mode (no GEMINI_API_KEY)';
    console.log(`Medical Report Analyzer listening on http://localhost:${PORT} — ${mode}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
