// Sends account emails (password reset) through Resend's HTTP API.
// Needs RESEND_API_KEY and EMAIL_FROM (e.g. "Botsmith <hello@yourdomain.com>", a domain verified in Resend).
// Without them email is off and callers fall back to Telegram.

export interface Email {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export const emailEnabled = (env: NodeJS.ProcessEnv = process.env) => !!(env.RESEND_API_KEY && env.EMAIL_FROM);

/** True when Resend accepted the email. Never throws: a failed send is logged by the caller. */
export async function sendEmail(email: Email, env: NodeJS.ProcessEnv = process.env): Promise<boolean> {
  if (!emailEnabled(env)) return false;
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: env.EMAIL_FROM, to: [email.to], subject: email.subject, text: email.text, html: email.html }),
      signal: AbortSignal.timeout(5_000),
    });
    return res.ok;
  } catch {
    return false;
  }
}
