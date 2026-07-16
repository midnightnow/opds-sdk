/**
 * OPDS Event Builders
 * Type-safe helpers for creating OPDS events
 */

import type {
  OPDSEventEnvelope,
  OPDSSource,
  ActivitySummaryData,
  TemperatureData,
  WeightData,
  HeartRateData,
  FeedingData,
  SleepData,
  LabResultData,
  ImagingStudyData,
  ImagingAnalysisData,
} from './types';

type EventBuilderInput<T> = {
  subject: string;
  data: T;
  event_time?: string;
  source?: Partial<OPDSSource>;
  idempotency_key?: string;
};

type PartialEvent<T> = Omit<OPDSEventEnvelope<T>, 'event_id' | 'opds_version' | 'source'> & {
  source?: Partial<OPDSSource>;
};

/**
 * Create an activity summary event
 *
 * @example
 * ```typescript
 * const event = activitySummary({
 *   subject: 'pet_12345',
 *   data: {
 *     step_count: 4500,
 *     active_minutes: 45,
 *     period_start: '2025-12-27T00:00:00Z',
 *     period_end: '2025-12-27T23:59:59Z',
 *   },
 * });
 * await client.send(event);
 * ```
 */
export function activitySummary(
  input: EventBuilderInput<ActivitySummaryData>
): PartialEvent<ActivitySummaryData> {
  return {
    event_type: 'opds.activity.summary.v1',
    subject: input.subject,
    event_time: input.event_time ?? new Date().toISOString(),
    data: input.data,
    source: input.source,
    idempotency_key: input.idempotency_key,
  };
}

/**
 * Create a temperature event
 *
 * @example
 * ```typescript
 * const event = temperature({
 *   subject: 'pet_12345',
 *   data: {
 *     temperature_celsius: 38.5,
 *     measurement_method: 'ear',
 *   },
 * });
 * ```
 */
export function temperature(
  input: EventBuilderInput<TemperatureData>
): PartialEvent<TemperatureData> {
  return {
    event_type: 'opds.vitals.temperature.v1',
    subject: input.subject,
    event_time: input.event_time ?? new Date().toISOString(),
    data: input.data,
    source: input.source,
    idempotency_key: input.idempotency_key,
  };
}

/**
 * Create a weight event
 *
 * @example
 * ```typescript
 * const event = weight({
 *   subject: 'pet_12345',
 *   data: {
 *     value: 25.5,
 *     unit: 'kg',
 *     body_condition_score: 5,
 *   },
 * });
 * ```
 */
export function weight(
  input: EventBuilderInput<WeightData>
): PartialEvent<WeightData> {
  return {
    event_type: 'opds.vitals.weight.v1',
    subject: input.subject,
    event_time: input.event_time ?? new Date().toISOString(),
    data: input.data,
    source: input.source,
    idempotency_key: input.idempotency_key,
  };
}

/**
 * Create a heart rate event
 *
 * @example
 * ```typescript
 * const event = heartRate({
 *   subject: 'pet_12345',
 *   data: {
 *     bpm: 80,
 *     resting_bpm: 60,
 *     hrv_ms: 45,
 *   },
 * });
 * ```
 */
export function heartRate(
  input: EventBuilderInput<HeartRateData>
): PartialEvent<HeartRateData> {
  return {
    event_type: 'opds.vitals.heart_rate.v1',
    subject: input.subject,
    event_time: input.event_time ?? new Date().toISOString(),
    data: input.data,
    source: input.source,
    idempotency_key: input.idempotency_key,
  };
}

/**
 * Create a feeding event
 *
 * @example
 * ```typescript
 * const event = feeding({
 *   subject: 'pet_12345',
 *   data: {
 *     amount: 150,
 *     unit: 'g',
 *     food_type: 'Hill\'s Science Diet',
 *     trigger: 'scheduled',
 *   },
 * });
 * ```
 */
export function feeding(
  input: EventBuilderInput<FeedingData>
): PartialEvent<FeedingData> {
  return {
    event_type: 'opds.nutrition.feeding.v1',
    subject: input.subject,
    event_time: input.event_time ?? new Date().toISOString(),
    data: input.data,
    source: input.source,
    idempotency_key: input.idempotency_key,
  };
}

/**
 * Create a sleep event
 *
 * @example
 * ```typescript
 * const event = sleep({
 *   subject: 'pet_12345',
 *   data: {
 *     duration_minutes: 480,
 *     deep_sleep_minutes: 180,
 *     light_sleep_minutes: 300,
 *     interruptions: 3,
 *     quality_score: 75,
 *   },
 * });
 * ```
 */
export function sleep(
  input: EventBuilderInput<SleepData>
): PartialEvent<SleepData> {
  return {
    event_type: 'opds.behavior.sleep.v1',
    subject: input.subject,
    event_time: input.event_time ?? new Date().toISOString(),
    data: input.data,
    source: input.source,
    idempotency_key: input.idempotency_key,
  };
}

/**
 * Create a lab result event
 *
 * @example
 * ```typescript
 * const event = labResult({
 *   subject: 'pet_12345',
 *   data: {
 *     test_name: 'Complete Blood Count',
 *     provider: 'IDEXX',
 *     collected_at: '2025-12-27T10:00:00Z',
 *     results: [
 *       { name: 'RBC', value: 6.8, unit: 'M/uL', reference_range: '5.5-8.5', status: 'normal' },
 *       { name: 'WBC', value: 18.5, unit: 'K/uL', reference_range: '5.5-16.9', status: 'high' },
 *     ],
 *   },
 * });
 * ```
 */
export function labResult(
  input: EventBuilderInput<LabResultData>
): PartialEvent<LabResultData> {
  return {
    event_type: 'opds.lab.result.v1',
    subject: input.subject,
    event_time: input.event_time ?? new Date().toISOString(),
    data: input.data,
    source: input.source,
    idempotency_key: input.idempotency_key,
  };
}

/**
 * Create an imaging study event
 *
 * @example
 * ```typescript
 * const event = imagingStudy({
 *   subject: 'pet_12345',
 *   data: {
 *     modality: 'xray',
 *     body_region: 'thorax',
 *     image_count: 2,
 *     indication: 'Coughing, rule out cardiac enlargement',
 *   },
 * });
 * ```
 */
export function imagingStudy(
  input: EventBuilderInput<ImagingStudyData>
): PartialEvent<ImagingStudyData> {
  return {
    event_type: 'opds.imaging.study.v1',
    subject: input.subject,
    event_time: input.event_time ?? new Date().toISOString(),
    data: input.data,
    source: input.source,
    idempotency_key: input.idempotency_key,
  };
}

/**
 * Create an AI imaging analysis event
 *
 * @example
 * ```typescript
 * const event = imagingAnalysis({
 *   subject: 'pet_12345',
 *   data: {
 *     study_ref: 'study_abc123',
 *     model: 'vetsorcery-thorax-v1',
 *     model_version: '1.2.0',
 *     confidence: 92,
 *     findings: [
 *       { description: 'Mild cardiac enlargement', severity: 'mild', confidence: 85 },
 *       { description: 'Clear lung fields', severity: 'normal', confidence: 95 },
 *     ],
 *     impression: 'Findings suggestive of early cardiomegaly',
 *   },
 * });
 * ```
 */
export function imagingAnalysis(
  input: EventBuilderInput<ImagingAnalysisData>
): PartialEvent<ImagingAnalysisData> {
  return {
    event_type: 'opds.imaging.analysis.v1',
    subject: input.subject,
    event_time: input.event_time ?? new Date().toISOString(),
    data: input.data,
    source: input.source,
    idempotency_key: input.idempotency_key,
  };
}

// Export all builders as namespace
export const events = {
  activitySummary,
  temperature,
  weight,
  heartRate,
  feeding,
  sleep,
  labResult,
  imagingStudy,
  imagingAnalysis,
};
