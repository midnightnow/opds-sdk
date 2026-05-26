/**
 * OPDS Event Validation
 * Client-side validation before sending
 */

import type { OPDSEventEnvelope, OPDSEventType } from './types';

const VALID_EVENT_TYPES: OPDSEventType[] = [
  'opds.activity.summary.v1',
  'opds.vitals.temperature.v1',
  'opds.vitals.weight.v1',
  'opds.vitals.heart_rate.v1',
  'opds.system.correction.v1',
  'opds.consent.grant.v1',
  'opds.consent.revoke.v1',
  'opds.nutrition.feeding.v1',
  'opds.vitals.respiratory.v1',
  'opds.location.geofence.v1',
  'opds.behavior.sleep.v1',
  'opds.lab.result.v1',
  'opds.imaging.study.v1',
  'opds.imaging.analysis.v1',
  'opds.prescription.dispense.v1',
  'opds.clinical.exam.v1',
];

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/;

/**
 * Validate an OPDS event envelope
 * Returns array of error messages (empty if valid)
 */
export function validateEvent(event: OPDSEventEnvelope): string[] {
  const errors: string[] = [];

  // Required fields
  if (!event.event_id) {
    errors.push('event_id is required');
  } else if (!UUID_REGEX.test(event.event_id)) {
    errors.push('event_id must be a valid UUID v4');
  }

  if (!event.event_type) {
    errors.push('event_type is required');
  } else if (!VALID_EVENT_TYPES.includes(event.event_type)) {
    errors.push(`event_type "${event.event_type}" is not a valid OPDS event type`);
  }

  if (!event.opds_version) {
    errors.push('opds_version is required');
  } else if (event.opds_version !== '0.1.0') {
    errors.push(`opds_version "${event.opds_version}" is not supported (expected 0.1.0)`);
  }

  if (!event.subject) {
    errors.push('subject is required');
  } else if (typeof event.subject !== 'string' || event.subject.length === 0) {
    errors.push('subject must be a non-empty string');
  }

  if (!event.event_time) {
    errors.push('event_time is required');
  } else if (!ISO_DATE_REGEX.test(event.event_time)) {
    errors.push('event_time must be ISO 8601 format (YYYY-MM-DDTHH:mm:ssZ)');
  }

  // Source validation
  if (!event.source) {
    errors.push('source is required');
  } else {
    if (!event.source.connector) {
      errors.push('source.connector is required');
    }
  }

  // Data validation
  if (event.data === undefined || event.data === null) {
    errors.push('data is required');
  }

  // Event-type specific validation
  if (event.event_type && event.data) {
    errors.push(...validateEventData(event.event_type, event.data));
  }

  return errors;
}

/**
 * Validate event-type specific data
 */
function validateEventData(eventType: OPDSEventType, data: unknown): string[] {
  const errors: string[] = [];
  const d = data as Record<string, unknown>;

  switch (eventType) {
    case 'opds.activity.summary.v1':
      if (!d.period_start) errors.push('data.period_start is required for activity.summary');
      if (!d.period_end) errors.push('data.period_end is required for activity.summary');
      break;

    case 'opds.vitals.temperature.v1':
      if (typeof d.value !== 'number') errors.push('data.value must be a number for temperature');
      if (!['celsius', 'fahrenheit'].includes(d.unit as string)) {
        errors.push('data.unit must be "celsius" or "fahrenheit" for temperature');
      }
      break;

    case 'opds.vitals.weight.v1':
      if (typeof d.value !== 'number') errors.push('data.value must be a number for weight');
      if (!['kg', 'lb', 'g'].includes(d.unit as string)) {
        errors.push('data.unit must be "kg", "lb", or "g" for weight');
      }
      break;

    case 'opds.vitals.heart_rate.v1':
      if (typeof d.bpm !== 'number') errors.push('data.bpm must be a number for heart_rate');
      if (typeof d.bpm === 'number' && (d.bpm < 20 || d.bpm > 300)) {
        errors.push('data.bpm must be between 20 and 300');
      }
      break;

    case 'opds.nutrition.feeding.v1':
      if (typeof d.amount !== 'number') errors.push('data.amount must be a number for feeding');
      if (!['g', 'oz', 'cups'].includes(d.unit as string)) {
        errors.push('data.unit must be "g", "oz", or "cups" for feeding');
      }
      if (!['scheduled', 'manual', 'on_demand'].includes(d.trigger as string)) {
        errors.push('data.trigger must be "scheduled", "manual", or "on_demand" for feeding');
      }
      break;

    case 'opds.lab.result.v1':
      if (!d.test_name) errors.push('data.test_name is required for lab.result');
      if (!d.provider) errors.push('data.provider is required for lab.result');
      if (!d.collected_at) errors.push('data.collected_at is required for lab.result');
      if (!Array.isArray(d.results)) errors.push('data.results must be an array for lab.result');
      break;

    case 'opds.imaging.study.v1':
      if (!d.modality) errors.push('data.modality is required for imaging.study');
      if (!d.body_region) errors.push('data.body_region is required for imaging.study');
      if (typeof d.image_count !== 'number') errors.push('data.image_count must be a number');
      break;

    case 'opds.imaging.analysis.v1':
      if (!d.study_ref) errors.push('data.study_ref is required for imaging.analysis');
      if (!d.model) errors.push('data.model is required for imaging.analysis');
      if (!d.model_version) errors.push('data.model_version is required for imaging.analysis');
      if (typeof d.confidence !== 'number') errors.push('data.confidence must be a number');
      break;
  }

  return errors;
}

/**
 * Check if an event type is valid
 */
export function isValidEventType(type: string): type is OPDSEventType {
  return VALID_EVENT_TYPES.includes(type as OPDSEventType);
}

/**
 * Get all valid event types
 */
export function getValidEventTypes(): OPDSEventType[] {
  return [...VALID_EVENT_TYPES];
}
