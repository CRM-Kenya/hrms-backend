/**
 * HRMS e-mail layout (B106): one clean, responsive, table-based HTML mail used for every notification
 * (inline CSS only, so Gmail / Outlook show it the same). Plain strings are escaped before they go in.
 */
const BRAND = '#5B2B95'

const escapeHtml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** Line breaks of the message become paragraphs */
const paragraphs = (text: string) =>
  text
    .split(/\n{1,}/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#2b2b3a;">${escapeHtml(line)}</p>`)
    .join('')

export type THrEmail = {
  /** Heading of the mail (the notification header) */
  title: string
  /** Name of the person the mail is for */
  recipientName?: string | null
  /** Body text, blank lines or line breaks start a new paragraph */
  message: string
  /** Text and link of the button; the button is left out when there is no link */
  actionLabel?: string
  actionUrl?: string | null
  /** Small line above the heading, e.g. the module name */
  category?: string
}

export const renderHrEmail = (mail: THrEmail): string => {
  const greeting = mail.recipientName ? `Dear ${escapeHtml(mail.recipientName)},` : 'Hello,'
  const button = mail.actionUrl
    ? `<table role="presentation" cellspacing="0" cellpadding="0" style="margin:22px 0 6px;"><tr><td style="background:${BRAND};border-radius:6px;">
         <a href="${escapeHtml(mail.actionUrl)}" style="display:inline-block;padding:12px 26px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;">${escapeHtml(mail.actionLabel || 'Open in HRMS')}</a>
       </td></tr></table>`
    : ''
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(mail.title)}</title></head>
<body style="margin:0;padding:0;background:#f3f1f7;font-family:Segoe UI,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f3f1f7;padding:24px 12px;"><tr><td align="center">
    <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:8px;overflow:hidden;border:1px solid #e6e1ee;">
      <tr><td style="background:${BRAND};padding:18px 28px;color:#ffffff;font-size:13px;letter-spacing:.6px;text-transform:uppercase;">${escapeHtml(mail.category || 'HR Management System')}</td></tr>
      <tr><td style="padding:28px 28px 8px;">
        <h1 style="margin:0 0 18px;font-size:21px;line-height:1.3;color:#1d1236;">${escapeHtml(mail.title)}</h1>
        <p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#2b2b3a;">${greeting}</p>
        ${paragraphs(mail.message)}
        ${button}
      </td></tr>
      <tr><td style="padding:18px 28px 26px;border-top:1px solid #eee9f4;font-size:12px;line-height:1.5;color:#7a748a;">
        This is an automated message from the HR Management System. Please do not reply to this e-mail.
      </td></tr>
    </table>
  </td></tr></table>
</body></html>`
}
