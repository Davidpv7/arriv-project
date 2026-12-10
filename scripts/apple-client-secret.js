// Usage: node scripts/apple-client-secret.js <path to AuthKey .p8> <Key ID> <Team ID>
// Makes the Apple client secret, checks it with Apple, copies it. Never prints it.
const c = require('crypto'),
  fs = require('fs'),
  { execFileSync } = require('child_process');
const [file, kid, team] = process.argv.slice(2);
const b = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const key = fs.readFileSync(file, 'utf8');
const now = Math.floor(Date.now() / 1000),
  exp = now + 180 * 86400;
const make = (sub) => {
  const m = `${b({ alg: 'ES256', kid })}.${b({ iss: team, iat: now, exp, aud: 'https://appleid.apple.com', sub })}`;
  return `${m}.${c.sign('sha256', Buffer.from(m), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url')}`;
};
const check = async (id) => {
  const r = await fetch('https://appleid.apple.com/auth/token', {
    method: 'POST',
    body: new URLSearchParams({
      client_id: id,
      client_secret: make(id),
      code: 'not-a-real-code',
      grant_type: 'authorization_code',
    }),
  });
  return (await r.json()).error;
};
(async () => {
  const web = await check('app.arriv.web'),
    app = await check('app.arriv');
  console.log(
    'web:',
    web,
    '| app:',
    app,
    '(invalid_grant = key accepted, invalid_client = key refused)',
  );
  if (web !== 'invalid_grant') process.exit(1);
  execFileSync('pbcopy', { input: make('app.arriv.web') });
  console.log('copied; expires', new Date(exp * 1000).toISOString().slice(0, 10));
})();
