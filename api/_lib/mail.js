// Sends through Resend. With no key (local dev) the email is printed instead so flows stay testable.
export async function sendMail({ to, subject, html, text }) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    // Never pretend to send in production: fail loudly so a missing key is noticed, and never log codes there.
    if (process.env.VERCEL) throw new Error('RESEND_API_KEY is not set');
    console.log(`\n[mail:dev] to=${to} subject=${subject}\n${text}\n`);
    return { dev: true };
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: process.env.MAIL_FROM || 'Secret Santa <hello@ganathavinash.site>', to, subject, html, text }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
  return res.json();
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function otpEmail(name, code) {
  const who = name ? esc(name) : 'there';
  return {
    subject: `Your Secret Santa code: ${code}`,
    text: `Hi ${name || 'there'},\n\nYour verification code is ${code}. It expires in 10 minutes.\n\nIf you didn't ask for this, you can ignore this email.\n\nThe Secret Santa`,
    html: `<div style="font-family:Georgia,serif;background:#faf7f0;padding:32px"><div style="max-width:440px;margin:auto;background:#fffdf8;border:1px solid #e4dcc9;border-radius:18px;padding:32px;color:#2b2f24">
<h1 style="font-size:22px;margin:0 0 12px">The Secret Santa</h1>
<p style="font-family:Arial,sans-serif;margin:0 0 20px">Hi ${who}, here is your verification code:</p>
<p style="font-family:Arial,sans-serif;font-size:34px;letter-spacing:8px;font-weight:700;margin:0 0 20px;color:#4a5239">${code}</p>
<p style="font-family:Arial,sans-serif;font-size:13px;color:#5b6150;margin:0">It expires in 10 minutes. If you didn't ask for it, you can ignore this email.</p></div></div>`,
  };
}
