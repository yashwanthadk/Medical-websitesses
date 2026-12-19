import type {
  BloodExplanationResult,
  BloodExtractionResult,
  ImagingDocExtractionResult,
  ImagingExplanationResult,
  Modality,
} from '../types/medical.ts';
import {
  buildMockBloodExplanation,
  buildMockImagingExplanation,
  getMockBloodExtraction,
  getMockImagingExtraction,
} from './mockData.ts';

import { configureSupabase } from './supabase.ts';

export interface AppConfig {
  mockMode: boolean;
  supabaseEnabled: boolean;
}

export async function fetchAppConfig(): Promise<AppConfig> {
  try {
    const response = await fetch('/api/config');
    if (!response.ok) return { mockMode: true, supabaseEnabled: false };
    const data = (await response.json()) as {
      mockMode?: boolean;
      supabase?: {
        enabled?: boolean;
        url?: string | null;
        publishableKey?: string | null;
      };
    };
    const client = data.supabase?.enabled
      ? configureSupabase(data.supabase.url, data.supabase.publishableKey)
      : configureSupabase(null, null);
    return {
      mockMode: Boolean(data.mockMode),
      supabaseEnabled: client !== null,
    };
  } catch {
    return { mockMode: true, supabaseEnabled: false };
  }
}

export async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      if (!base64) {
        reject(new Error('Could not read the selected file.'));
        return;
      }
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('Could not read the selected file.'));
    reader.readAsDataURL(file);
  });
}

export async function extractDocumentData(params: {
  modality: Modality;
  file?: File;
  mockSampleVariant?: 'standard' | 'no_written_text';
  forceMock?: boolean;
}): Promise<{
  isMock: boolean;
  bloodExtraction?: BloodExtractionResult;
  imagingExtraction?: ImagingDocExtractionResult;
}> {
  if (params.forceMock) {
    await new Promise((r) => setTimeout(r, 700));
    if (params.modality === 'blood') {
      return { isMock: true, bloodExtraction: getMockBloodExtraction() };
    }
    return {
      isMock: true,
      imagingExtraction: getMockImagingExtraction(
        params.modality,
        params.mockSampleVariant === 'no_written_text',
      ),
    };
  }

  if (!params.file) {
    throw new Error('Please choose a PDF, JPG, or PNG file to upload.');
  }

  const base64Data = await fileToBase64(params.file);
  const response = await fetch('/api/analyze/extract', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      modality: params.modality,
      mimeType: params.file.type,
      fileName: params.file.name,
      base64Data,
      mockSampleVariant: params.mockSampleVariant ?? 'standard',
    }),
  });

  const payload = (await response.json().catch(() => null)) as {
    error?: string;
    isMock?: boolean;
    bloodExtraction?: BloodExtractionResult;
    imagingExtraction?: ImagingDocExtractionResult;
  } | null;

  if (!response.ok || !payload) {
    throw new Error(
      payload?.error || 'We could not read this document right now. Please try again.',
    );
  }

  return {
    isMock: Boolean(payload.isMock),
    bloodExtraction: payload.bloodExtraction,
    imagingExtraction: payload.imagingExtraction,
  };
}

export async function explainConfirmedData(params: {
  modality: Modality;
  isMock: boolean;
  bloodExtraction?: BloodExtractionResult;
  imagingExtraction?: ImagingDocExtractionResult;
}): Promise<{
  bloodExplanation?: BloodExplanationResult;
  imagingExplanation?: ImagingExplanationResult;
}> {
  if (params.isMock) {
    await new Promise((r) => setTimeout(r, 550));
    if (params.modality === 'blood' && params.bloodExtraction) {
      return {
        bloodExplanation: buildMockBloodExplanation(params.bloodExtraction),
      };
    }
    if (params.imagingExtraction) {
      return {
        imagingExplanation: buildMockImagingExplanation(params.imagingExtraction),
      };
    }
    throw new Error('Missing confirmed report values.');
  }

  const response = await fetch('/api/analyze/explain', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      modality: params.modality,
      bloodExtraction: params.bloodExtraction,
      imagingExtraction: params.imagingExtraction,
    }),
  });

  const payload = (await response.json().catch(() => null)) as {
    error?: string;
    bloodExplanation?: BloodExplanationResult;
    imagingExplanation?: ImagingExplanationResult;
  } | null;

  if (!response.ok || !payload) {
    throw new Error(
      payload?.error ||
        'We could not generate the plain-language explanation. Please try again.',
    );
  }

  return {
    bloodExplanation: payload.bloodExplanation,
    imagingExplanation: payload.imagingExplanation,
  };
}
