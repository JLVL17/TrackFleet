export const testPassword = 'TestingTrackFleet2026!';
export const testDeviceKey = 'test-device-key-trackfleet';
export async function authenticated(base, email = 'admin@trackfleet.bo') {
  const request = (path, body, token) =>
    fetch(base + path, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    });
  let response = await request('/api/auth/login', { email, password: testPassword });
  if (!response.ok) throw new Error(`Login falló: ${response.status}`);
  let session = await response.json();
  if (session.user.mustChangePassword) {
    const changed = await request(
      '/api/auth/profile',
      { ...session.user, currentPassword: testPassword, newPassword: 'NewTrackFleet2026!' },
      session.token,
    );
    if (!changed.ok) throw new Error(`Cambio de contraseña falló: ${await changed.text()}`);
    response = await request('/api/auth/login', { email, password: 'NewTrackFleet2026!' });
    session = await response.json();
  }
  return session;
}
