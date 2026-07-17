/**
 * OPDS SDK Type Definitions
 * Open Pet Data Standard v0.1.0
 */

// =============================================================================
// CORE EVENT ENVELOPE
// =============================================================================

/**
 * OPDS Event Types - Versioned event identifiers
 */
export type OPDSEventType =
  // Stable (✅ schema in opds-spec/schemas — conformance-tested)
  | 'opds.activity.summary.v1'
  | 'opds.vitals.temperature.v1'
  | 'opds.vitals.weight.v1'
  | 'opds.system.correction.v1'
  | 'opds.consent.grant.v1'
  | 'opds.consent.revoke.v1'
  // Draft (in EVENT_REGISTRY.md — consumers should accept-and-store but not
  // build hard logic on the payload shape; sleep has a schema as of v0.4.0)
  | 'opds.behavior.sleep.v1'
  | 'opds.vitals.heart_rate.v1'
  | 'opds.vitals.respiratory.v1'
  | 'opds.nutrition.feeding.v1'
  | 'opds.location.geofence.v1'
  | 'opds.lab.result.v1'
  | 'opds.imaging.study.v1'
  | 'opds.imaging.analysis.v1'
  // Proposed (registry rows only — subject to change or withdrawal)
  | 'opds.prescription.dispense.v1'
  | 'opds.clinical.exam.v1';

/**
 * Event source identification
 */
export interface OPDSSource {
  /** Connector/integration identifier (e.g., "fitbark", "idexx", "whistle") */
  connector: string;
  /**
   * Unique device or service identifier. REQUIRED — the envelope schema
   * (opds-envelope-0.1.0, `additionalProperties: false`) requires it and
   * validateEvent() has always enforced it; this type previously lied.
   */
  device_id: string;
  /** Vendor-side account reference */
  account_id?: string;
  // NOTE: firmware_version / arbitrary metadata are NOT part of OPDSSource per
  // the frozen 0.1.0 envelope schema — put vendor extras in envelope.extensions.
}

/**
 * Core OPDS event envelope - wraps all event data
 */
export interface OPDSEventEnvelope<T = unknown> {
  /** Unique event identifier (UUID v4) */
  event_id: string;
  /** Versioned event type */
  event_type: OPDSEventType;
  /** OPDS specification version */
  opds_version: '0.1.0';
  /** Pet identifier (opaque to OPDS, resolved by consumer) */
  subject: string;
  /** When the event occurred (ISO 8601) */
  event_time: string;
  /** Event source identification */
  source: OPDSSource;
  /** Event-specific payload */
  data: T;
  /** For late-arriving data corrections */
  idempotency_key?: string;
  /** Sequence for ordered events */
  sequence_number?: number;
  /** Free-form metadata */
  extensions?: Record<string, unknown>;
}

// =============================================================================
// EVENT DATA PAYLOADS
// =============================================================================

/**
 * Activity summary from wearables/collars
 */
export interface ActivitySummaryData {
  /** Steps counted in period */
  step_count?: number;
  /** Minutes of activity */
  active_minutes?: number;
  /** Distance traveled in meters */
  distance_meters?: number;
  /** Calories burned estimate */
  calories_burned?: number;
  /** Activity score (device-specific, 0-100) */
  activity_score?: number;
  /** Period start (ISO 8601) */
  period_start: string;
  /** Period end (ISO 8601) */
  period_end: string;
}

/**
 * Body temperature reading
 */
export interface TemperatureData {
  /** Body temperature in Celsius (canonical unit per opds-spec) */
  temperature_celsius: number;
  /** Measurement method */
  measurement_method?: 'rectal' | 'axillary' | 'ear' | 'implant' | 'unknown';
  /** Whether the reading is outside the normal range */
  is_abnormal?: boolean;
  /** Severity classification */
  severity?: 'normal' | 'low' | 'elevated' | 'fever' | 'critical';
  /** Species context for range interpretation */
  species_context?: 'dog' | 'cat' | 'rabbit' | 'bird' | 'reptile' | 'other';
  /** Confidence (0-1) */
  confidence?: number;
}

/**
 * Weight measurement
 */
export interface WeightData {
  /** Weight value */
  value: number;
  /** Unit: kg, lb, g */
  unit: 'kg' | 'lb' | 'g';
  /** Body condition score (1-9 scale) */
  body_condition_score?: number;
}

/**
 * Heart rate data
 */
export interface HeartRateData {
  /** Heart rate in BPM */
  bpm: number;
  /** Resting heart rate */
  resting_bpm?: number;
  /** Maximum detected */
  max_bpm?: number;
  /** Heart rate variability (ms) */
  hrv_ms?: number;
  /** Measurement quality (0-100) */
  quality?: number;
}

/**
 * Feeding event from smart feeders
 */
export interface FeedingData {
  /** Amount dispensed */
  amount: number;
  /** Unit: g, oz, cups */
  unit: 'g' | 'oz' | 'cups';
  /** Food type/brand */
  food_type?: string;
  /** Scheduled or manual */
  trigger: 'scheduled' | 'manual' | 'on_demand';
  /** Amount consumed (if measurable) */
  consumed?: number;
}

/**
 * Sleep pattern data
 */
export interface SleepData {
  /** Total sleep duration in minutes */
  duration_minutes: number;
  /** Deep sleep minutes */
  deep_sleep_minutes?: number;
  /** Light sleep minutes */
  light_sleep_minutes?: number;
  /** Number of interruptions */
  interruptions?: number;
  /** Sleep quality score (0-100) */
  quality_score?: number;
}

/**
 * Lab result data
 */
export interface LabResultData {
  /** Test name */
  test_name: string;
  /** Lab provider */
  provider: string;
  /** Accession/sample ID */
  accession_id?: string;
  /** Collection timestamp */
  collected_at: string;
  /** Results array */
  results: LabResultItem[];
  /** Overall interpretation */
  interpretation?: string;
  /** PDF report URL */
  report_url?: string;
}

export interface LabResultItem {
  /** Analyte name */
  name: string;
  /** Measured value */
  value: number | string;
  /** Unit of measurement */
  unit: string;
  /** Reference range */
  reference_range?: string;
  /** Status flag */
  status: 'normal' | 'low' | 'high' | 'critical_low' | 'critical_high';
}

/**
 * Imaging study metadata
 */
export interface ImagingStudyData {
  /** Study type */
  modality: 'xray' | 'ultrasound' | 'ct' | 'mri' | 'dental';
  /** Body region */
  body_region: string;
  /** Number of images */
  image_count: number;
  /** DICOM study UID */
  study_uid?: string;
  /** Image URLs or references */
  image_refs?: string[];
  /** Ordering indication */
  indication?: string;
}

/**
 * AI imaging analysis
 */
export interface ImagingAnalysisData {
  /** Reference to study */
  study_ref: string;
  /** AI model used */
  model: string;
  /** Model version */
  model_version: string;
  /** Findings */
  findings: ImagingFinding[];
  /** Overall impression */
  impression?: string;
  /** Confidence score (0-100) */
  confidence: number;
}

export interface ImagingFinding {
  /** Finding description */
  description: string;
  /** Severity */
  severity: 'normal' | 'mild' | 'moderate' | 'severe';
  /** Location in image */
  location?: string;
  /** Confidence for this finding */
  confidence: number;
}

// =============================================================================
// SDK CONFIGURATION
// =============================================================================

/**
 * OPDS Client configuration
 */
export interface OPDSClientConfig {
  /** Webhook URL for event ingestion */
  webhookUrl: string;
  /** API key for authentication */
  apiKey: string;
  /** Connector name (your integration identifier) */
  connector: string;
  /** Device ID (optional, can be set per-event) */
  deviceId?: string;
  /** Request timeout in ms (default: 30000) */
  timeout?: number;
  /** Number of retries on failure (default: 3) */
  retries?: number;
  /** Retry delay in ms (default: 1000) */
  retryDelay?: number;
  /** Enable debug logging */
  debug?: boolean;
}

/**
 * Response from OPDS ingestion
 */
export interface OPDSResponse {
  /** Whether event was accepted */
  success: boolean;
  /** Event ID assigned by consumer */
  event_id: string;
  /** Ingest timestamp */
  ingested_at: string;
  /** Any warnings */
  warnings?: string[];
}

/**
 * Batch response
 */
export interface OPDSBatchResponse {
  /** Total events submitted */
  total: number;
  /** Successfully ingested */
  accepted: number;
  /** Rejected events */
  rejected: number;
  /** Per-event results */
  results: Array<{
    event_id: string;
    success: boolean;
    error?: string;
  }>;
}

/**
 * SDK errors
 */
export class OPDSError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly statusCode?: number,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = 'OPDSError';
  }
}

export class OPDSValidationError extends OPDSError {
  constructor(
    message: string,
    public readonly errors: string[]
  ) {
    super(message, 'VALIDATION_ERROR');
    this.name = 'OPDSValidationError';
  }
}

export class OPDSNetworkError extends OPDSError {
  constructor(message: string, statusCode?: number) {
    super(message, 'NETWORK_ERROR', statusCode);
    this.name = 'OPDSNetworkError';
  }
}
