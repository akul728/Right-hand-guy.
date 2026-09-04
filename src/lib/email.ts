import "server-only";

/**
 * Email delivery. Uses Resend when RESEND_API_KEY is configured; otherwise the
 * message is logged server-side and the caller surfaces the link in the UI
 * (development fallback) instead of silently pretending an email was sent.
 */

export type DeliveryResult = { delivered: boolean; reason?: string };

export function isEmailConfigured() {
  return Boolean(process.env.RESEND_API_KEY);
}

export async function sendEmail(input: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<DeliveryResult> {
  if (!isEmailConfigured()) {
    // eslint-disable-next-line no-console
    console.info(`[email:dev] To: ${input.to}\nSubject: ${input.subject}\n${input.text}`);
    return { delivered: false, reason: "RESEND_API_KEY not configured" };
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM ?? "JEE Study OS <onboarding@resend.dev>",
        to: [input.to],
        subject: input.subject,
        html: input.html,
        text: input.text,
      }),
    });
    if (!response.ok) {
      return { delivered: false, reason: `Resend responded ${response.status}` };
    }
    return { delivered: true };
  } catch (error) {
    return { delivered: false, reason: error instanceof Error ? error.message : "Unknown error" };
  }
}

export async function sendPasswordResetEmail(to: string, resetUrl: string) {
  return sendEmail({
    to,
    subject: "Reset your JEE Study OS password",
    text: `Reset your password using this link (valid for 1 hour): ${resetUrl}`,
    html: `<p>We received a request to reset your JEE Study OS password.</p>
<p><a href="${resetUrl}">Choose a new password</a> — this link is valid for one hour.</p>
<p>If you didn't request this, you can safely ignore this email.</p>`,
  });
}
