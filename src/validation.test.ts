/**
 * Conformance tests for validateEvent, driven by the canonical opds-spec
 * example fixtures (../../opds-spec/examples). The spec repo is the source of
 * truth: every file in examples/valid MUST validate clean, and every file in
 * examples/invalid MUST produce at least one error. If the spec adds fixtures,
 * these tests pick them up automatically — no per-event test maintenance.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, existsSync } from 'fs';
import { join } from 'path';
import { validateEvent } from './validation';
import type { OPDSEventEnvelope } from './types';

const SPEC_EXAMPLES = join(__dirname, '..', '..', 'opds-spec', 'examples');

function loadDir(dir: string): Array<{ name: string; event: OPDSEventEnvelope }> {
  const full = join(SPEC_EXAMPLES, dir);
  if (!existsSync(full)) return [];
  return readdirSync(full)
    .filter((f) => f.endsWith('.json'))
    .map((f) => ({
      name: f,
      event: JSON.parse(readFileSync(join(full, f), 'utf8')) as OPDSEventEnvelope,
    }));
}

describe('opds-spec conformance fixtures', () => {
  const valid = loadDir('valid');
  const invalid = loadDir('invalid');

  it('found spec fixtures (guard against silently-skipped suite)', () => {
    expect(valid.length).toBeGreaterThan(0);
    expect(invalid.length).toBeGreaterThan(0);
  });

  for (const { name, event } of loadDir('valid')) {
    it(`valid/${name} passes validation`, () => {
      expect(validateEvent(event)).toEqual([]);
    });
  }

  for (const { name, event } of loadDir('invalid')) {
    it(`invalid/${name} is rejected`, () => {
      expect(validateEvent(event).length).toBeGreaterThan(0);
    });
  }
});

describe('ratified enum enforcement (RFC-0002)', () => {
  const base = (over: Partial<OPDSEventEnvelope>): OPDSEventEnvelope =>
    ({
      event_id: '7b2c3d4e-5f6a-7b8c-9d0e-1f2a3b4c5d6e',
      opds_version: '0.1.0',
      subject: 'pet_55a_barni',
      event_time: '2025-12-27T14:30:00Z',
      source: { connector: 'test', device_id: 'test_1' },
      ...over,
    }) as OPDSEventEnvelope;

  it('consent.revoke rejects a reason outside the schema enum', () => {
    const errors = validateEvent(
      base({
        event_type: 'opds.consent.revoke.v1',
        data: {
          consent_id: 'a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d',
          reason: 'because_i_felt_like_it',
          effective_time: '2025-12-27T14:30:00Z',
        },
      })
    );
    expect(errors.some((e) => e.includes('data.reason'))).toBe(true);
  });

  it('system.correction rejects a correction_type outside the schema enum', () => {
    const errors = validateEvent(
      base({
        event_type: 'opds.system.correction.v1',
        data: {
          correction_type: 'vibes',
          original_event_ids: ['7b2c3d4e-5f6a-7b8c-9d0e-1f2a3b4c5d6e'],
          reason: 'test',
          corrected_data: {},
        },
      })
    );
    expect(errors.some((e) => e.includes('data.correction_type'))).toBe(true);
  });

  it('draft event types (no ratified schema) pass with zero field checks', () => {
    // location.geofence has no field-level schema yet — still falls through to
    // the warn branch. (sleep used to be here; it now has a real case below.)
    const errors = validateEvent(
      base({
        event_type: 'opds.location.geofence.v1',
        data: { anything: 'goes-until-schema-ratified' },
      })
    );
    expect(errors).toEqual([]);
  });

  it('behavior.sleep requires duration_minutes (post-op loop, aiva.md §11)', () => {
    const errors = validateEvent(
      base({
        event_type: 'opds.behavior.sleep.v1',
        data: { quality_score: 75 },
      })
    );
    expect(errors.some((e) => e.includes('data.duration_minutes'))).toBe(true);
  });

  it('behavior.sleep rejects a quality_score outside 0..100', () => {
    const errors = validateEvent(
      base({
        event_type: 'opds.behavior.sleep.v1',
        data: { duration_minutes: 480, quality_score: 150 },
      })
    );
    expect(errors.some((e) => e.includes('data.quality_score'))).toBe(true);
  });

  it('behavior.sleep accepts a valid duration + in-range score', () => {
    const errors = validateEvent(
      base({
        event_type: 'opds.behavior.sleep.v1',
        data: { duration_minutes: 480, quality_score: 45 },
      })
    );
    expect(errors).toEqual([]);
  });

  it('vitals.weight rejects a unit outside kg/lb/g', () => {
    const errors = validateEvent(
      base({
        event_type: 'opds.vitals.weight.v1',
        data: { value: 25.5, unit: 'stone' },
      })
    );
    expect(errors.some((e) => e.includes('data.unit'))).toBe(true);
  });

  it('vitals.weight rejects a body_condition_score outside 1..9', () => {
    const errors = validateEvent(
      base({
        event_type: 'opds.vitals.weight.v1',
        data: { value: 25.5, unit: 'kg', body_condition_score: 12 },
      })
    );
    expect(errors.some((e) => e.includes('data.body_condition_score'))).toBe(true);
  });
});

describe('event_time accepts RFC 3339, not just Zulu', () => {
  const base = (event_time: string): OPDSEventEnvelope =>
    ({
      event_id: '7b2c3d4e-5f6a-7b8c-9d0e-1f2a3b4c5d6e',
      opds_version: '0.1.0',
      subject: 'pet_55a_barni',
      event_type: 'opds.behavior.sleep.v1',
      source: { connector: 'test', device_id: 'test_1' },
      data: { any: 'thing' },
      event_time,
    }) as OPDSEventEnvelope;

  const timeErr = (t: string) =>
    validateEvent(base(t)).filter((e) => e.includes('event_time'));

  it.each([
    '2026-01-01T00:00:00Z',
    '2026-01-01T00:00:00.123Z',
    '2026-01-01T00:00:00.123456Z',
    '2026-01-01T00:00:00+10:00', // offset — regressed the old Zulu-only regex
    '2026-01-01T00:00:00-05:00',
  ])('accepts %s', (t) => {
    expect(timeErr(t)).toEqual([]);
  });

  it.each(['2026-01-01 00:00:00', '2026-01-01T00:00:00', 'not-a-date'])(
    'rejects %s',
    (t) => {
      expect(timeErr(t).length).toBeGreaterThan(0);
    }
  );
});
