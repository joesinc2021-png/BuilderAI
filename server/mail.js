/**
 * Outbound mail for password recovery.
 * Uses Resend when RESEND_API_KEY is configured; otherwise the code is written
 * to the server log and the API reports that delivery is not configured.
 */

export function mailConfigured() {
  return Boolean(process.env.RESEND_API_KEY);
}

export async function sendResetCode(user, code) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.log(`[mail] Password reset code for ${user.email}: ${code}`);
    return { delivered: false, channel: 'server-log' };
  }
  const from = process.env.BUILDERAI_MAIL_FROM || 'BuilderAI <onboarding@resend.dev>';
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [user.email],
        subject: 'Your BuilderAI password reset code',
        text: `Hello ${user.name || 'there'},\n\nYour BuilderAI password reset code is: ${code}\n\nThis code expires in 30 minutes. If you did not request a password reset, you can safely ignore this email.`,
        html: `<div style="font-family:system-ui,sans-serif;background:#090B14;color:#F7F8FF;padding:32px;border-radius:16px">
          <h2 style="margin:0 0 16px;color:#F7F8FF">Reset your BuilderAI password</h2>
          <p style="color:#A2A9BD;margin:0 0 16px">Hello ${escapeHtml(user.name || 'there')}, use this code to reset your password. It expires in 30 minutes.</p>
          <div style="font-size:32px;font-weight:700;letter-spacing:8px;color:#8157FF;background:#171D30;padding:16px 24px;border-radius:12px;display:inline-block">${code}</div>
          <p style="color:#A2A9BD;margin:24px 0 0;font-size:13px">If you did not request this, you can ignore this email.</p>
        </div>`,
      }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      console.error(`[mail] Resend rejected the message (${res.status}): ${body.slice(0, 300)}`);
      return { delivered: false, channel: 'resend-error' };
    }
    return { delivered: true, channel: 'resend' };
  } catch (err) {
    console.error('[mail] Failed to send reset email:', err.message);
    return { delivered: false, channel: 'network-error' };
  }
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
