/**
 * @petsorcery/opds-sdk
 * Open Pet Data Standard SDK
 *
 * Send pet health telemetry to any OPDS-compatible consumer.
 *
 * @example
 * ```typescript
 * import { OPDSClient, events } from '@petsorcery/opds-sdk';
 *
 * const client = new OPDSClient({
 *   webhookUrl: 'https://api.vetsorcery.com/opds/ingest',
 *   apiKey: process.env.OPDS_API_KEY!,
 *   connector: 'my-smart-collar',
 * });
 *
 * // Using event builders
 * await client.send(events.activitySummary({
 *   subject: 'pet_55a_barni',
 *   data: {
 *     step_count: 4500,
 *     active_minutes: 45,
 *     period_start: '2025-12-27T00:00:00Z',
 *     period_end: '2025-12-27T23:59:59Z',
 *   },
 * }));
 *
 * // Or directly
 * await client.send({
 *   event_type: 'opds.vitals.temperature.v1',
 *   subject: 'pet_55a_barni',
 *   data: { value: 38.5, unit: 'celsius' },
 * });
 * ```
 *
 * @packageDocumentation
 */

// Client
export { OPDSClient, createClient } from './client';

// Types
export type {
  OPDSClientConfig,
  OPDSEventEnvelope,
  OPDSEventType,
  OPDSSource,
  OPDSResponse,
  OPDSBatchResponse,
  ActivitySummaryData,
  TemperatureData,
  WeightData,
  HeartRateData,
  FeedingData,
  SleepData,
  LabResultData,
  LabResultItem,
  ImagingStudyData,
  ImagingAnalysisData,
  ImagingFinding,
} from './types';

// Errors
export {
  OPDSError,
  OPDSValidationError,
  OPDSNetworkError,
} from './types';

// Validation
export {
  validateEvent,
  isValidEventType,
  getValidEventTypes,
} from './validation';

// Event builders
export {
  events,
  activitySummary,
  temperature,
  weight,
  heartRate,
  feeding,
  sleep,
  labResult,
  imagingStudy,
  imagingAnalysis,
} from './events';
