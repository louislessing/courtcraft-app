export class AIEndpointError extends Error {
  status: number;
  details: string;
  quotaExhausted: boolean;
  constructor(message: string, opts: { status: number; details?: string; quotaExhausted?: boolean }) {
    super(message);
    this.name = 'AIEndpointError';
    this.status = opts.status;
    this.details = opts.details ?? '';
    this.quotaExhausted = opts.quotaExhausted ?? false;
  }
}

export async function callAIEndpoint(endpoint: string, payload: object) {
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const data = await response.json();

    if (!response.ok || data.error) {
      console.error('API Route Error:', {
        error: data.error,
        details: data.details,
      });
      throw new AIEndpointError(data.error || `Request failed: ${response.status}`, {
        status: response.status,
        details: data.details,
        quotaExhausted: Boolean(data.quotaExhausted) || response.status === 402,
      });
    }

    return data;
  } catch (error) {
    // Only log non-AIEndpointError instances — AIEndpointError was already
    // logged above with full context. This avoids the noisy duplicate trace.
    if (!(error instanceof AIEndpointError)) {
      console.error('API request error:', error);
    }
    throw error;
  }
}
