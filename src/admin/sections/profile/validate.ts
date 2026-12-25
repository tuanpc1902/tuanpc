export const MAX_LENGTH = 1000;

export type FieldError = 'email' | 'url' | 'long' | null;

/** Empty is allowed: the button is simply hidden. */
export function checkEmail(value: string): FieldError {
  const text = value.trim();
  if (!text) return null;
  if (text.length > MAX_LENGTH) return 'long';
  return /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(text) ? null : 'email';
}

/** Empty is allowed. Otherwise an https address with a real-looking domain. */
export function checkHttpsUrl(value: string): FieldError {
  const text = value.trim();
  if (!text) return null;
  if (text.length > MAX_LENGTH) return 'long';
  if (/\s/.test(text)) return 'url';
  try {
    const url = new URL(text);
    return url.protocol === 'https:' && /^[^.]+(\.[^.]+)+$/.test(url.hostname) ? null : 'url';
  } catch {
    return 'url';
  }
}
