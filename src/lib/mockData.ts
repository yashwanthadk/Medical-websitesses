import type {
  BloodExplanationResult,
  BloodExtractionResult,
  ImagingDocExtractionResult,
  ImagingExplanationResult,
} from '../types/medical.ts';
import { SAFETY_COPY, evaluateAgainstPrintedRange } from './safety.ts';

export function getMockBloodExtraction(): BloodExtractionResult {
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

export function buildMockBloodExplanation(
  extraction: BloodExtractionResult,
): BloodExplanationResult {
  const meanings: Record<string, { plain: string; context: string }> = {
    hemoglobin: {
      plain:
        'Hemoglobin is a protein inside red blood cells that helps carry oxygen from your lungs to the rest of your body.',
      context:
        'Hydration, altitude, and general health history are among the many everyday factors a clinician considers when reading this number.',
    },
    'white blood cell count (wbc)': {
      plain:
        'White blood cells are part of your immune system. This count measures how many are in a sample of your blood.',
      context:
        'Short-term stress, recent physical activity, and normal day-to-day variation can all influence white blood cell counts.',
    },
    'fasting glucose': {
      plain:
        'Glucose is a type of sugar in the blood that gives your body energy. A fasting test checks this level after you have not eaten for several hours.',
      context:
        'What and when you last ate or drank, sleep, and stress can shift a single glucose reading. Your clinician looks at trends and your full health picture.',
    },
    'ldl cholesterol': {
      plain:
        'LDL is one of the proteins that moves cholesterol through your bloodstream. Doctors often review it alongside other cholesterol numbers.',
      context:
        'Diet patterns, family history, age, and overall health are all part of how a clinician decides whether this number matters for you.',
    },
    'vitamin d, 25-hydroxy': {
      plain:
        'This test measures the main stored form of vitamin D in the blood. Vitamin D helps the body absorb calcium and supports bone and muscle health.',
      context:
        'Sun exposure, season, skin tone, and dietary intake can affect vitamin D levels. Units and target ranges can vary by laboratory.',
    },
    'tsh (thyroid-stimulating hormone)': {
      plain:
        'TSH is a signal made by the pituitary gland in the brain that tells the thyroid gland how actively to work.',
      context:
        'Time of day, recent illness, and individual baseline differences can all play a role when a clinician interprets TSH.',
    },
  };

  const items = extraction.items.map((item) => {
    const key = (item.test_name ?? '').trim().toLowerCase();
    const matched = meanings[key];
    const status = evaluateAgainstPrintedRange(item.value, item.reference_range);

    let statusText: string = SAFETY_COPY.cannotDetermineText;
    if (status === 'within') {
      statusText = `Your printed value (${item.value}${item.unit ? ` ${item.unit}` : ''}) is within the report's printed reference range (${item.reference_range}).`;
    } else if (status === 'outside') {
      statusText = `Your printed value (${item.value}${item.unit ? ` ${item.unit}` : ''}) is outside the report's printed reference range (${item.reference_range}).`;
    }

    return {
      test_name: item.test_name?.trim() || 'Unnamed test',
      plain_meaning:
        matched?.plain ||
        'This is a laboratory measurement printed on your report. Because test names and formats vary between labs, ask your clinician what it checks for you specifically.',
      status_vs_report_range: statusText,
      context_note: `${
        matched?.context ||
        'A single number rarely tells the full story on its own.'
      } Please discuss this result with a qualified clinician.`,
    };
  });

  const outsideNames = extraction.items
    .filter((i) => evaluateAgainstPrintedRange(i.value, i.reference_range) === 'outside')
    .map((i) => i.test_name)
    .filter(Boolean);

  const missingNames = extraction.items
    .filter((i) => !i.reference_range?.trim() || !i.unit?.trim())
    .map((i) => i.test_name)
    .filter(Boolean);

  const questions: string[] = [];
  if (outsideNames.length > 0) {
    questions.push(
      `For ${outsideNames.join(' and ')}, how should I understand these numbers compared with my previous results and overall health?`,
    );
  }
  if (missingNames.length > 0) {
    questions.push(
      `My copy of the report did not clearly print the unit or reference range for ${missingNames.join(', ')}. Could you share the complete values from the lab?`,
    );
  }
  questions.push(
    'Do any of these printed results need a follow-up test later on, or should they simply be tracked over time?',
  );
  questions.push(
    'Were there any preparation steps—such as fasting or timing—that could have affected any of these numbers?',
  );

  return {
    items,
    questions_for_doctor: questions.slice(0, 5),
    emergency_note: SAFETY_COPY.emergencyWarning,
  };
}

export function getMockImagingExtraction(
  modality: 'xray' | 'ecg',
  noWrittenText = false,
): ImagingDocExtractionResult {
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

export function buildMockImagingExplanation(
  extraction: ImagingDocExtractionResult,
): ImagingExplanationResult {
  const measurementDict: Record<string, { plain: string; context: string }> = {
    'ventricular rate (heart rate)': {
      plain: 'The number of heartbeats counted in one minute when the printout was recorded.',
      context: 'Activity level, caffeine, stress, and resting state all affect heart rate.',
    },
    'pr interval': {
      plain:
        'The printed time, in milliseconds, that an electrical signal takes to move from the upper chambers to the lower chambers of the heart.',
      context: 'This number is printed directly by the machine and is reviewed by a clinician.',
    },
    'qrs duration': {
      plain:
        'The printed time, in milliseconds, that it takes for the electrical signal to travel through the lower chambers of the heart.',
      context: 'Only the machine-printed text is shown here; the tracing itself is not read.',
    },
    'qt / qtc interval': {
      plain:
        'A printed timing value measuring how long the lower chambers take to electrically reset between beats. QTc adjusts that timing for heart rate.',
      context: 'No reference range was printed for this line on the sample document.',
    },
    'cardiothoracic ratio (printed text)': {
      plain:
        'A ratio sometimes typed into written chest X-ray reports comparing printed width notes.',
      context: 'This reflects only the typed text line, never a measurement taken from an image.',
    },
  };

  const measurements = extraction.printed_measurements.map((m) => {
    const key = (m.name ?? '').trim().toLowerCase();
    const info = measurementDict[key];
    const status = evaluateAgainstPrintedRange(m.value, m.reference_range);
    let statusText: string = SAFETY_COPY.cannotDetermineText;
    if (status === 'within') {
      statusText = `Printed value (${m.value}${m.unit ? ` ${m.unit}` : ''}) is within the printed range (${m.reference_range}).`;
    } else if (status === 'outside') {
      statusText = `Printed value (${m.value}${m.unit ? ` ${m.unit}` : ''}) is outside the printed range (${m.reference_range}).`;
    }

    return {
      name: m.name?.trim() || 'Unnamed printed measurement',
      plain_meaning:
        info?.plain ||
        'This is a printed label and value found on your document. Only the printed text is read; ask your clinician what it means in your case.',
      status_vs_report_range: statusText,
      context_note: `${
        info?.context || 'Printed values should be confirmed on your original document.'
      } Please discuss this with a qualified clinician.`,
    };
  });

  const noWrittenText = extraction.report_text_sections.length === 0;
  const text_explanations = noWrittenText
    ? []
    : extraction.report_text_sections.map((section) => ({
        heading: section.heading?.trim() || 'Written Report Section',
        plain_explanation: `In simpler words, this printed section states: "${section.text.trim()}" It reflects only the text written on the document—this tool does not examine the image or waveform itself. Your ordering clinician can explain how this wording relates to you.`,
      }));

  const questions: string[] = [
    'Can you walk me through what the written summary on this document means for my visit?',
  ];
  if (extraction.printed_measurements.some((m) => !m.reference_range?.trim())) {
    questions.push(
      'One or more printed measurements did not include a reference range on my copy. How do you interpret those numbers for me?',
    );
  }
  questions.push(
    'Have you reviewed the original image or tracing directly, and is there anything important not captured in the printed text?',
  );
  questions.push('Should we schedule any follow-up or compare this with a prior report?');

  return {
    measurements,
    text_explanations,
    questions_for_doctor: questions.slice(0, 5),
    emergency_note: SAFETY_COPY.emergencyWarning,
    no_written_text: noWrittenText,
  };
}
