/**
 * Unified streaming event contract for U04.
 * Names align with docs/ui3/AI-STREAMING-CONTRACT.md
 */

export type StreamEventName =
  | 'response.started'
  | 'response.text.delta'
  | 'response.tool.started'
  | 'response.tool.completed'
  | 'response.artifact.created'
  | 'response.completed'
  | 'response.cancelled'
  | 'response.failed'
  | 'response.route'
  /** Legacy aliases kept during transition */
  | 'route'
  | 'delta'
  | 'done'
  | 'error';

export type StreamEnvelope = {
  event: StreamEventName;
  conversationId: string;
  requestId: string;
  sequence: number;
  timestamp: string;
  data: Record<string, unknown>;
};

export class StreamSequencer {
  private seq = 0;
  constructor(
    private readonly conversationId: string,
    private readonly requestId: string,
  ) {}

  next(event: StreamEventName, data: Record<string, unknown>): StreamEnvelope {
    this.seq += 1;
    return {
      event,
      conversationId: this.conversationId,
      requestId: this.requestId,
      sequence: this.seq,
      timestamp: new Date().toISOString(),
      data,
    };
  }
}
