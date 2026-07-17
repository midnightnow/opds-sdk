/**
 * OPDS Client - Send events to OPDS-compatible consumers
 */

import { randomUUID } from 'node:crypto';
import type {
  OPDSClientConfig,
  OPDSEventEnvelope,
  OPDSEventType,
  OPDSResponse,
  OPDSBatchResponse,
  OPDSSource,
} from './types';
import { OPDSError, OPDSNetworkError, OPDSValidationError } from './types';
import { validateEvent } from './validation';

const OPDS_VERSION = '0.1.0';

/**
 * OPDS Client for sending pet health telemetry
 *
 * @example
 * ```typescript
 * const client = new OPDSClient({
 *   webhookUrl: 'https://api.vetsorcery.com/opds/ingest',
 *   apiKey: process.env.OPDS_API_KEY!,
 *   connector: 'my-smart-collar',
 * });
 *
 * await client.send({
 *   event_type: 'opds.activity.summary.v1',
 *   subject: 'pet_55a_barni',
 *   data: {
 *     step_count: 4500,
 *     active_minutes: 45,
 *     period_start: '2025-12-27T00:00:00Z',
 *     period_end: '2025-12-27T23:59:59Z',
 *   },
 * });
 * ```
 */
export class OPDSClient {
  private config: Required<OPDSClientConfig>;

  constructor(config: OPDSClientConfig) {
    this.config = {
      timeout: 30000,
      retries: 3,
      retryDelay: 1000,
      debug: false,
      deviceId: '',
      ...config,
    };

    if (!this.config.webhookUrl) {
      throw new OPDSError('webhookUrl is required', 'CONFIG_ERROR');
    }
    if (!this.config.apiKey) {
      throw new OPDSError('apiKey is required', 'CONFIG_ERROR');
    }
    if (!this.config.connector) {
      throw new OPDSError('connector is required', 'CONFIG_ERROR');
    }
  }

  /**
   * Send a single OPDS event
   */
  async send<T>(
    event: Omit<OPDSEventEnvelope<T>, 'event_id' | 'opds_version' | 'source'> & {
      source?: Partial<OPDSSource>;
      device_id?: string;
    }
  ): Promise<OPDSResponse> {
    const fullEvent = this.buildEvent(event);

    // Validate before sending
    const errors = validateEvent(fullEvent);
    if (errors.length > 0) {
      throw new OPDSValidationError('Event validation failed', errors);
    }

    return this.sendWithRetry(fullEvent);
  }

  /**
   * Send multiple events in a batch
   */
  async sendBatch<T>(
    events: Array<
      Omit<OPDSEventEnvelope<T>, 'event_id' | 'opds_version' | 'source'> & {
        source?: Partial<OPDSSource>;
        device_id?: string;
      }
    >,
    options?: { retries?: number }
  ): Promise<OPDSBatchResponse> {
    const fullEvents = events.map((e) => this.buildEvent(e));

    // Validate all events
    const allErrors: string[] = [];
    fullEvents.forEach((event, i) => {
      const errors = validateEvent(event);
      if (errors.length > 0) {
        allErrors.push(`Event ${i}: ${errors.join(', ')}`);
      }
    });

    if (allErrors.length > 0) {
      throw new OPDSValidationError('Batch validation failed', allErrors);
    }

    return this.sendBatchWithRetry(fullEvents, options?.retries ?? this.config.retries);
  }

  /**
   * Build a complete event envelope from partial input
   */
  private buildEvent<T>(
    partial: Omit<OPDSEventEnvelope<T>, 'event_id' | 'opds_version' | 'source'> & {
      source?: Partial<OPDSSource>;
      device_id?: string;
    }
  ): OPDSEventEnvelope<T> {
    const deviceId = partial.device_id ?? partial.source?.device_id ?? this.config.deviceId;
    if (!deviceId) {
      // The 0.1.0 envelope schema requires source.device_id; fail at build time
      // with a clear message instead of a validation error at send time.
      throw new OPDSValidationError(
        'source.device_id is required — set config.deviceId or pass device_id/source.device_id per event.',
        ['source.device_id is required']
      );
    }

    return {
      event_id: randomUUID(),
      opds_version: OPDS_VERSION,
      event_type: partial.event_type,
      subject: partial.subject,
      event_time: partial.event_time ?? new Date().toISOString(),
      source: {
        connector: partial.source?.connector ?? this.config.connector,
        device_id: deviceId,
        ...(partial.source?.account_id ? { account_id: partial.source.account_id } : {}),
      },
      data: partial.data,
      idempotency_key: partial.idempotency_key,
      sequence_number: partial.sequence_number,
      extensions: partial.extensions,
    };
  }

  /**
   * Send with retry logic
   */
  private async sendWithRetry(
    event: OPDSEventEnvelope,
    attempt = 1
  ): Promise<OPDSResponse> {
    try {
      return await this.doSend(event);
    } catch (error) {
      if (attempt < this.config.retries && this.isRetryable(error)) {
        this.log(`Retry ${attempt}/${this.config.retries} after ${this.config.retryDelay}ms`);
        await this.sleep(this.config.retryDelay * attempt);
        return this.sendWithRetry(event, attempt + 1);
      }
      throw error;
    }
  }

  /**
   * Send batch with retry logic
   */
  private async sendBatchWithRetry(
    events: OPDSEventEnvelope[],
    retries: number,
    attempt = 1
  ): Promise<OPDSBatchResponse> {
    try {
      return await this.doSendBatch(events);
    } catch (error) {
      if (attempt < retries && this.isRetryable(error)) {
        this.log(`Batch retry ${attempt}/${retries}`);
        await this.sleep(this.config.retryDelay * attempt);
        return this.sendBatchWithRetry(events, retries, attempt + 1);
      }
      throw error;
    }
  }

  /**
   * Perform the actual HTTP request
   */
  private async doSend(event: OPDSEventEnvelope): Promise<OPDSResponse> {
    this.log(`Sending event: ${event.event_type} for ${event.subject}`);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.config.timeout);

    try {
      const response = await fetch(this.config.webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.config.apiKey}`,
          'X-OPDS-Version': OPDS_VERSION,
        },
        body: JSON.stringify(event),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorBody = await response.text();
        throw new OPDSNetworkError(
          `HTTP ${response.status}: ${errorBody}`,
          response.status
        );
      }

      return (await response.json()) as OPDSResponse;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  /**
   * Perform batch HTTP request
   */
  private async doSendBatch(events: OPDSEventEnvelope[]): Promise<OPDSBatchResponse> {
    this.log(`Sending batch of ${events.length} events`);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.config.timeout);

    try {
      const response = await fetch(`${this.config.webhookUrl}/batch`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.config.apiKey}`,
          'X-OPDS-Version': OPDS_VERSION,
        },
        body: JSON.stringify({ events }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorBody = await response.text();
        throw new OPDSNetworkError(
          `HTTP ${response.status}: ${errorBody}`,
          response.status
        );
      }

      return (await response.json()) as OPDSBatchResponse;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  /**
   * Check if error is retryable
   */
  private isRetryable(error: unknown): boolean {
    if (error instanceof OPDSNetworkError) {
      // Retry on 5xx errors or connection issues
      return !error.statusCode || error.statusCode >= 500;
    }
    // Retry on network failures
    return error instanceof Error && error.name === 'AbortError';
  }

  /**
   * Sleep helper
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Debug logger
   */
  private log(message: string): void {
    if (this.config.debug) {
      console.log(`[OPDS] ${message}`);
    }
  }
}

/**
 * Create a preconfigured client instance
 */
export function createClient(config: OPDSClientConfig): OPDSClient {
  return new OPDSClient(config);
}
