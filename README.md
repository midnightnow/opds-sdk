# @petsorcery/opds-sdk

Open Pet Data Standard (OPDS) SDK — send pet health telemetry to any OPDS-compatible consumer.

[![npm version](https://img.shields.io/npm/v/@petsorcery/opds-sdk.svg)](https://www.npmjs.com/package/@petsorcery/opds-sdk)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

## What is OPDS?

The **Open Pet Data Standard** is a CloudEvents-inspired protocol for pet health device telemetry. It defines a common envelope format so smart collars, scales, lab analyzers, and AI services can all speak the same language.

- Spec: [github.com/midnightnow/opds-spec](https://github.com/midnightnow/opds-spec)
- Docs: [opds-studio.web.app](https://opds-studio.web.app)

## Install

```bash
npm install @petsorcery/opds-sdk
```

## Quick Start

```typescript
import { OPDSClient, events } from '@petsorcery/opds-sdk';

const client = new OPDSClient({
  webhookUrl: 'https://vetsorcery.com/api/v1/opds/ingest',
  apiKey: process.env.OPDS_API_KEY!,
  connector: 'my-smart-collar',
});

// Send an activity summary
await client.send(events.activitySummary({
  subject: 'pet_55a_barni',
  data: {
    step_count: 4500,
    active_minutes: 45,
    period_start: '2025-12-27T00:00:00Z',
    period_end: '2025-12-27T23:59:59Z',
  },
}));
```

## Event Builders

Type-safe helpers for every supported event type:

```typescript
import { events } from '@petsorcery/opds-sdk';

// Vitals
events.temperature({ subject, data: { value: 38.5, unit: 'celsius', method: 'ear' } });
events.weight({ subject, data: { value: 25.5, unit: 'kg' } });
events.heartRate({ subject, data: { bpm: 80, resting_bpm: 60 } });

// Nutrition & Behavior
events.feeding({ subject, data: { amount: 150, unit: 'g', trigger: 'scheduled' } });
events.sleep({ subject, data: { duration_minutes: 480, quality_score: 75 } });

// Clinical
events.labResult({ subject, data: { test_name: 'CBC', provider: 'IDEXX', collected_at: '...', results: [...] } });
events.imagingStudy({ subject, data: { modality: 'xray', body_region: 'thorax', image_count: 2 } });
events.imagingAnalysis({ subject, data: { study_ref: '...', model: 'vetsorcery-thorax-v1', model_version: '1.0.0', confidence: 92, findings: [...] } });
```

## Raw Events

You can also send events without builders:

```typescript
await client.send({
  event_type: 'opds.vitals.temperature.v1',
  subject: 'pet_55a_barni',
  data: { value: 38.5, unit: 'celsius' },
});
```

## Batch Sending

```typescript
const batch = [
  events.activitySummary({ subject: 'pet_1', data: { ... } }),
  events.activitySummary({ subject: 'pet_2', data: { ... } }),
];

const result = await client.sendBatch(batch);
console.log(`${result.accepted}/${result.total} accepted`);
```

## Configuration

```typescript
const client = new OPDSClient({
  webhookUrl: 'https://vetsorcery.com/api/v1/opds/ingest', // Required
  apiKey: 'your-api-key',                                // Required
  connector: 'my-device-name',                           // Required
  deviceId: 'device-serial-123',                         // Optional (can set per-event)
  timeout: 30000,                                        // Default: 30s
  retries: 3,                                            // Default: 3
  retryDelay: 1000,                                      // Default: 1s (exponential backoff)
  debug: false,                                          // Default: false
});
```

## Validation

Events are validated client-side before sending. You can also validate manually:

```typescript
import { validateEvent, isValidEventType, getValidEventTypes } from '@petsorcery/opds-sdk';

// Check if an event type string is valid
isValidEventType('opds.vitals.temperature.v1'); // true

// Get all supported event types
getValidEventTypes(); // ['opds.activity.summary.v1', ...]

// Validate a full event envelope (returns error strings)
const errors = validateEvent(envelope);
if (errors.length > 0) {
  console.error('Invalid:', errors);
}
```

## Error Handling

```typescript
import { OPDSError, OPDSValidationError, OPDSNetworkError } from '@petsorcery/opds-sdk';

try {
  await client.send(event);
} catch (e) {
  if (e instanceof OPDSValidationError) {
    console.error('Validation failed:', e.errors);
  } else if (e instanceof OPDSNetworkError) {
    console.error(`HTTP ${e.statusCode}:`, e.message);
  } else if (e instanceof OPDSError) {
    console.error(`SDK error [${e.code}]:`, e.message);
  }
}
```

## Supported Event Types

### v0.1.0 (Current)

| Event Type | Builder | Description |
|---|---|---|
| `opds.activity.summary.v1` | `events.activitySummary()` | Activity from wearables |
| `opds.vitals.temperature.v1` | `events.temperature()` | Temperature readings |
| `opds.vitals.weight.v1` | `events.weight()` | Weight measurements |
| `opds.vitals.heart_rate.v1` | `events.heartRate()` | Heart rate data |
| `opds.nutrition.feeding.v1` | `events.feeding()` | Smart feeder events |
| `opds.behavior.sleep.v1` | `events.sleep()` | Sleep patterns |
| `opds.lab.result.v1` | `events.labResult()` | Laboratory results |
| `opds.imaging.study.v1` | `events.imagingStudy()` | Imaging metadata |
| `opds.imaging.analysis.v1` | `events.imagingAnalysis()` | AI imaging interpretation |
| `opds.system.correction.v1` | — | Late-arriving corrections |
| `opds.consent.grant.v1` | — | Data sharing consent |
| `opds.consent.revoke.v1` | — | Consent revocation |

## Requirements

- Node.js >= 18.0.0
- Uses native `fetch` (no polyfill needed on Node 18+)

## License

MIT — see [LICENSE](./LICENSE)
