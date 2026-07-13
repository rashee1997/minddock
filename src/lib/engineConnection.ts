export class EngineUnreachableError extends Error {
  constructor(baseUrl: string) {
    super(`Could not reach engine at ${baseUrl}`);
    this.name = 'EngineUnreachableError';
  }
}

/**
 * fetch() rejects with a TypeError specifically for network-level failures
 * (connection refused, DNS failure, etc.) in both browsers and Node/undici,
 * which is what distinguishes "engine unreachable" from a generic error
 * such as a bad HTTP status.
 */
export async function checkEngineConnection(baseUrl: string): Promise<void> {
  let response: Response;
  try {
    response = await fetch(`${baseUrl}/models`);
  } catch (err) {
    if (err instanceof TypeError) {
      throw new EngineUnreachableError(baseUrl);
    }
    throw err;
  }

  if (!response.ok) {
    throw new Error(`Engine at ${baseUrl} responded with status ${response.status}`);
  }
}
