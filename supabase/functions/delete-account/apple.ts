// Disconnects Arriv from someone's Apple Account when they delete theirs (Apple requires it).
// Needs three secrets: APPLE_TEAM_ID, APPLE_KEY_ID and APPLE_PRIVATE_KEY (the .p8 file's text).

const CLIENT_ID = 'app.arriv';

const base64url = (data: Uint8Array | string) => {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
};

/** The short-lived signed token Apple accepts as our client secret. */
export async function appleClientSecret(teamId: string, keyId: string, privateKey: string) {
  const der = Uint8Array.from(
    atob(privateKey.replace(/\\n/g, '\n').replace(/-----[^-]+-----|\s/g, '')),
    (c) => c.charCodeAt(0),
  );
  const algorithm = { name: 'ECDSA', namedCurve: 'P-256' };
  const key = await crypto.subtle.importKey('pkcs8', der, algorithm, false, ['sign']);
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: 'ES256', kid: keyId }));
  const claims = base64url(
    JSON.stringify({
      iss: teamId,
      iat: now,
      exp: now + 300,
      aud: 'https://appleid.apple.com',
      sub: CLIENT_ID,
    }),
  );
  const signature = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    key,
    new TextEncoder().encode(`${header}.${claims}`),
  );
  return `${header}.${claims}.${base64url(new Uint8Array(signature))}`;
}

const post = (path: string, body: Record<string, string>) =>
  fetch(`https://appleid.apple.com/auth/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(body),
    signal: AbortSignal.timeout(8000),
  });

/**
 * Swaps the app's one-time code for a token and revokes it. Never throws: a problem at
 * Apple must not stop someone deleting their account. Returns whether it worked.
 */
export async function revokeApple(code: string, appleUserId: string): Promise<boolean> {
  try {
    const teamId = Deno.env.get('APPLE_TEAM_ID');
    const keyId = Deno.env.get('APPLE_KEY_ID');
    const privateKey = Deno.env.get('APPLE_PRIVATE_KEY');
    if (!teamId || !keyId || !privateKey) throw new Error('Apple secrets are not set');

    const client = {
      client_id: CLIENT_ID,
      client_secret: await appleClientSecret(teamId, keyId, privateKey),
    };
    const exchanged = await post('token', { ...client, code, grant_type: 'authorization_code' });
    if (!exchanged.ok) throw new Error(`token exchange failed (${exchanged.status})`);
    const tokens: { refresh_token: string; id_token: string } = await exchanged.json();

    // The phone may be signed in to a different Apple Account: only disconnect this one.
    const payload = tokens.id_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    if (JSON.parse(atob(payload)).sub !== appleUserId) throw new Error('different Apple Account');

    const revoked = await post('revoke', {
      ...client,
      token: tokens.refresh_token,
      token_type_hint: 'refresh_token',
    });
    if (!revoked.ok) throw new Error(`revoke failed (${revoked.status})`);
    return true;
  } catch (error) {
    console.error('Apple revoke:', error instanceof Error ? error.message : 'unknown error');
    return false;
  }
}
