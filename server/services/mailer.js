import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

// Messages "sent" in console mode, kept for tests and local debugging.
const outbox = [];

export function getOutbox() {
  return outbox;
}

export function clearOutbox() {
  outbox.length = 0;
}

/**
 * Sends an email through Resend when RESEND_API_KEY is set. In development
 * without a key, prints it to the server log instead.
 */
export async function sendEmail({ to, subject, text }) {
  if (env.emailMode === 'console') {
    outbox.push({ to, subject, text });
    if (!env.isTest) {
      console.log(
        `\n--- Email (development mode: printed, not sent) ---\nTo: ${to}\nSubject: ${subject}\n\n${text}\n---------------------------------------------------\n`
      );
    }
    return;
  }

  if (env.emailMode === 'disabled') {
    throw new ApiError(503, 'Email is not set up on this server.');
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.resendApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ from: env.emailFrom, to: [to], subject, text }),
  });
  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new Error(`Resend returned ${response.status}: ${body.slice(0, 300)}`);
  }
}
