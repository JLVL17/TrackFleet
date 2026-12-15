export function isSessionToken(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value);
}

export function nativeSessionScript(token: string): string {
  // Storage can be disabled in a WebView. Session delivery must still work.
  return `(() => {
    const token = ${JSON.stringify(token)};
    try { sessionStorage.setItem('trackfleet.session', token); } catch (_) {}
    window.dispatchEvent(new CustomEvent('trackfleet:native-session', { detail: token }));
  })(); true;`;
}
