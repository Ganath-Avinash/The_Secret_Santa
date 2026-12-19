// Email through Resend (domain verified there), key kept in SSM Parameter Store and read once per cold start.
// Without MAIL_PROVIDER=resend (local dev, tests) nothing is sent; the message is returned so tests can look at it.
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function emailFor(title, body, link, buttonText = 'Open The Secret Santa') {
  const text = `${title}\n\n${body}\n\n${link}`;
  const html = `<div style="font-family:Georgia,serif;background:#faf7f0;padding:32px"><div style="max-width:460px;margin:auto;background:#fffdf8;border:1px solid #e4dcc9;border-radius:18px;padding:32px;color:#2b2f24">
<h1 style="font-size:22px;margin:0 0 12px">${esc(title)}</h1>
<p style="font-family:Arial,sans-serif;margin:0 0 20px">${esc(body)}</p>
<p style="margin:0"><a href="${esc(link)}" style="font-family:Arial,sans-serif;display:inline-block;background:#4a5239;color:#fffdf8;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:700">${esc(buttonText)}</a></p></div></div>`;
  return { subject: title, text, html };
}

async function ssmKey(param) {
  const { SSMClient, GetParameterCommand } = await import('@aws-sdk/client-ssm'); // loaded lazily so tests need no AWS SDK
  const r = await new SSMClient({}).send(new GetParameterCommand({ Name: param, WithDecryption: true }));
  return r.Parameter.Value;
}

export function createMailer({ env = process.env, fetchImpl = globalThis.fetch, getKey = ssmKey } = {}) {
  let key; // cached for the life of the warm Lambda
  const outbox = [];
  async function sendMail({ to, subject, html, text }) {
    if (env.MAIL_PROVIDER !== 'resend') { outbox.push({ to, subject, text }); return { dev: true }; }
    if (!key) key = await getKey(env.RESEND_KEY_PARAM);
    const res = await fetchImpl('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: env.MAIL_FROM || 'Secret Santa <hello@ganathavinash.site>', to, subject, html, text }),
    });
    if (!res.ok) throw new Error(`Resend ${res.status}`); // the body is not logged: it can echo the address
    return res.json();
  }
  return { sendMail, outbox };
}
