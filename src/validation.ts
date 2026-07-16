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

// The ratified envelope schema (opds-envelope-0.1.0) says `format: uuid` —
// ANY RFC 4122 shape, not v4-only. A v4-only regex here rejected every one of
// the spec's own valid example fixtures (caught by validation.test.ts).
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// RFC 3339 date-time (what JSON Schema `format: date-time` ratifies): optional
// fractional seconds of any precision, and either 'Z' or a ±HH:MM UTC offset.
// Deliberately NOT limited to 'Z' + 3-digit fractions — that rejected
// spec-valid timestamps like '2026-01-01T00:00:00+10:00'.
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/i;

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
    errors.push('event_id must be a valid UUID');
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
    errors.push('event_time must be RFC 3339 date-time (e.g. 2026-01-01T00:00:00Z or 2026-01-01T00:00:00+10:00)');
  }

  // Source validation — envelope schema requires BOTH connector and device_id.
  if (!event.source) {
    errors.push('source is required');
  } else {
    if (!event.source.connector) {
      errors.push('source.connector is required');
    }
    if (!event.source.device_id) {
      errors.push('source.device_id is required');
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
    // Payload shapes below track the canonical opds-spec JSON Schemas
    // (opds-spec/schemas/*), which are the tagged, conformance-tested source
    // of truth — not the reverse.
    case 'opds.activity.summary.v1':
      // schema: opds-activity-summary-v1 → required [step_count, active_minutes], both minimum 0
      if (typeof d.step_count !== 'number') errors.push('data.step_count must be a number for activity.summary');
      else if (d.step_count < 0) errors.push('data.step_count must be >= 0 for activity.summary');
      if (typeof d.active_minutes !== 'number') errors.push('data.active_minutes must be a number for activity.summary');
      else if (d.active_minutes < 0) errors.push('data.active_minutes must be >= 0 for activity.summary');
      break;

    case 'opds.vitals.temperature.v1':
      // schema: opds-vitals-temperature-v1 → required [temperature_celsius]
      if (typeof d.temperature_celsius !== 'number') {
        errors.push('data.temperature_celsius must be a number for temperature');
      }
      break;

    case 'opds.consent.grant.v1':
      // schema: opds-consent-grant-v1 → required [consent_id, scope, grantor, grantee, valid_from];
      // scope items are a closed enum in the ratified schema.
      for (const k of ['consent_id', 'scope', 'grantor', 'grantee', 'valid_from']) {
        if (!d[k]) errors.push(`data.${k} is required for consent.grant`);
      }
      if (Array.isArray(d.scope)) {
        const validScopes = [
          'activity.read', 'vitals.read', 'location.read', 'feeding.read',
          'all.read', 'share.clinic', 'share.research',
        ];
        for (const s of d.scope as unknown[]) {
          if (!validScopes.includes(s as string)) {
            errors.push(`data.scope contains invalid scope "${String(s)}" for consent.grant`);
          }
        }
      }
      break;

    case 'opds.consent.revoke.v1':
      // schema: opds-consent-revoke-v1 → required [consent_id, reason, effective_time];
      // reason is a closed enum in the ratified schema.
      for (const k of ['consent_id', 'reason', 'effective_time']) {
        if (!d[k]) errors.push(`data.${k} is required for consent.revoke`);
      }
      if (
        d.reason !== undefined &&
        !['owner_request', 'expired', 'platform_action', 'legal_order'].includes(d.reason as string)
      ) {
        errors.push(
          'data.reason must be one of "owner_request", "expired", "platform_action", "legal_order" for consent.revoke'
        );
      }
      break;

    case 'opds.system.correction.v1':
      // schema: opds-system-correction-v1 → required [correction_type, original_event_ids, reason, corrected_data];
      // correction_type is a closed enum in the ratified schema.
      for (const k of ['correction_type', 'original_event_ids', 'reason', 'corrected_data']) {
        if (!d[k]) errors.push(`data.${k} is required for system.correction`);
      }
      if (
        d.correction_type !== undefined &&
        !['recalibration', 'late_arrival', 'error_fix', 'device_drift'].includes(d.correction_type as string)
      ) {
        errors.push(
          'data.correction_type must be one of "recalibration", "late_arrival", "error_fix", "device_drift" for system.correction'
        );
      }
      if (d.original_event_ids !== undefined && !Array.isArray(d.original_event_ids)) {
        errors.push('data.original_event_ids must be an array for system.correction');
      }
      break;

    case 'opds.vitals.weight.v1':
      // schema: opds-vitals-weight-v1 → required [value (>=0), unit (kg|lb|g)];
      // body_condition_score optional, integer 1..9. Stable/RFC-0001.
      if (typeof d.value !== 'number') errors.push('data.value must be a number for weight');
      else if (d.value < 0) errors.push('data.value must be >= 0 for weight');
      if (!['kg', 'lb', 'g'].includes(d.unit as string)) {
        errors.push('data.unit must be "kg", "lb", or "g" for weight');
      }
      if (d.body_condition_score !== undefined) {
        if (typeof d.body_condition_score !== 'number') {
          errors.push('data.body_condition_score must be a number for weight');
        } else if (d.body_condition_score < 1 || d.body_condition_score > 9) {
          errors.push('data.body_condition_score must be between 1 and 9 for weight');
        }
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

    case 'opds.behavior.sleep.v1':
      // schema: opds-behavior-sleep-v1 → required [duration_minutes] (0..1440);
      // quality_score optional but 0..100 when present — the field the
      // VetSorcery post-op monitoring loop reads (aiva.md §11: < 60 = pain flag).
      if (typeof d.duration_minutes !== 'number') {
        errors.push('data.duration_minutes must be a number for behavior.sleep');
      } else if (d.duration_minutes < 0 || d.duration_minutes > 1440) {
        errors.push('data.duration_minutes must be between 0 and 1440 for behavior.sleep');
      }
      if (d.quality_score !== undefined) {
        if (typeof d.quality_score !== 'number') {
          errors.push('data.quality_score must be a number for behavior.sleep');
        } else if (d.quality_score < 0 || d.quality_score > 100) {
          errors.push('data.quality_score must be between 0 and 100 for behavior.sleep');
        }
      }
      break;

    // These event types are valid (declared in VALID_EVENT_TYPES) but have no
    // field-level schema yet: vitals.respiratory, location.geofence,
    // prescription.dispense, clinical.exam. (system.correction, consent.grant,
    // consent.revoke and behavior.sleep now have real cases above, matching
    // their opds-spec schemas.) Previously the schemaless ones fell through
    // silently and were reported as structurally valid with zero field checks —
    // giving callers false confidence.
    // We warn (non-silent) rather than reject, so the SDK can still emit these
    // first-class events; full schemas are Phase-2 work before any ingestion
    // gateway trusts SDK-side validation. See docs/marketing/ASO_APPLIED_PLAYBOOK.md §9.
    default:
      console.warn(
        `[OPDS] No field-level validation implemented for event type "${eventType}". ` +
          `Payload accepted as structurally valid but data fields were NOT checked.`
      );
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
