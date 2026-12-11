/**
 * This device's memory of its push subscription: the endpoint the server
 * last accepted. Browser storage can refuse (private browsing, blocked site
 * data), and a refusal must never be mistaken for push failing, so every use
 * goes through these.
 */
export const PUSH_ENDPOINT_KEY = 'nf-push-endpoint';

export function rememberEndpoint(endpoint: string): void {
  try {
    localStorage.setItem(PUSH_ENDPOINT_KEY, endpoint);
  } catch {
    // Not kept: the next renewal is simply taken from the settings page instead.
  }
}

export function rememberedEndpoint(): string | null {
  try {
    return localStorage.getItem(PUSH_ENDPOINT_KEY);
  } catch {
    return null;
  }
}

export function forgetEndpoint(): void {
  try {
    localStorage.removeItem(PUSH_ENDPOINT_KEY);
  } catch {
    // Nothing was kept.
  }
}
