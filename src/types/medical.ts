export type Modality = 'blood' | 'xray' | 'ecg';

export type ConfidenceLevel = 'high' | 'medium' | 'low';

export type RangeStatus = 'within' | 'outside' | 'cannot_determine';

export type AppRoute =
  | '/'
  | '/login'
  | '/consent'
  | '/upload'
  | '/review'
  | '/result'
  | '/history'
  | '/reviewer';

export interface UserSession {
  userId: string;
  email: string;
  isGuest: boolean;
  startedAt: string;
  lastActivityAt: string;
}

export interface ConsentRecord {
  version: string;
  acceptedAt: string;
  authorizedUpload: boolean;
  informationalUnderstanding: boolean;
}

export interface UploadMetadata {
  reportDate: string;
  facilityName: string;
  bodyPart?: string; // X-ray
  recordingType?: string; // ECG
}

export interface BloodExtractedItem {
  id: string;
  test_name: string | null;
  value: string | null;
  unit: string | null;
  reference_range: string | null;
  page: number;
  confidence: ConfidenceLevel;
  userConfirmed?: boolean;
}

export interface BloodExtractionResult {
  document_type: string | null;
  report_date: string | null;
  lab_name: string | null;
  patient_name?: string | null;
  items: BloodExtractedItem[];
  unreadable_sections: string[];
}

export interface BloodItemExplanation {
  test_name: string;
  plain_meaning: string;
  status_vs_report_range: string;
  context_note: string;
}

export interface BloodExplanationResult {
  items: BloodItemExplanation[];
  questions_for_doctor: string[];
  emergency_note: string;
}

export interface PrintedMeasurement {
  id: string;
  name: string | null;
  value: string | null;
  unit: string | null;
  reference_range: string | null;
  confidence: ConfidenceLevel;
  userConfirmed?: boolean;
}

export interface ReportTextSection {
  id: string;
  heading: string | null;
  text: string;
  userConfirmed?: boolean;
}

export interface ImagingDocExtractionResult {
  doc_type: string | null;
  report_date: string | null;
  facility: string | null;
  device_name?: string | null;
  patient_name?: string | null;
  printed_measurements: PrintedMeasurement[];
  report_text_sections: ReportTextSection[];
  unreadable_sections: string[];
}

export interface ImagingMeasurementExplanation {
  name: string;
  plain_meaning: string;
  status_vs_report_range: string;
  context_note: string;
}

export interface ImagingSectionExplanation {
  heading: string;
  plain_explanation: string;
}

export interface ImagingExplanationResult {
  measurements: ImagingMeasurementExplanation[];
  text_explanations: ImagingSectionExplanation[];
  questions_for_doctor: string[];
  emergency_note: string;
  no_written_text: boolean;
}

export interface SavedReport {
  id: string;
  ownerId: string;
  modality: Modality;
  fileName: string;
  fileSizeBytes: number;
  fileMimeType: string;
  createdAt: string;
  updatedAt: string;
  status: 'draft_review' | 'completed';
  isMock: boolean;
  metadata?: UploadMetadata;
  bloodExtraction?: BloodExtractionResult;
  bloodExplanation?: BloodExplanationResult;
  imagingExtraction?: ImagingDocExtractionResult;
  imagingExplanation?: ImagingExplanationResult;
  flaggedForReview: boolean;
  flagReasons: string[];
  reviewedAt?: string;
  reviewedByNote?: string;
}

export type FeedbackCategory =
  | 'Extraction error'
  | 'Unclear explanation'
  | 'Safety concern'
  | 'Other';

export interface FeedbackEntry {
  id: string;
  reportId: string | null;
  category: FeedbackCategory;
  message: string;
  createdAt: string;
}

export interface ActiveUploadDraft {
  modality: Modality;
  fileName: string;
  fileSizeBytes: number;
  fileMimeType: string;
  metadata?: UploadMetadata;
  isMock: boolean;
  bloodExtraction?: BloodExtractionResult;
  imagingExtraction?: ImagingDocExtractionResult;
}
