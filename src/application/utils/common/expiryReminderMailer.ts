import { env } from '@/infrastructure/env/env'
import { sendEmail } from './mailer'
import { TSendMail } from '@/application/useCase/hrms/expiryReminderMailUseCase'

/** Sender of the HR reminder mails: HR_SENDER_EMAIL, else the default sender of the platform */
const sender = () => process.env['HR_SENDER_EMAIL'] || env.DEFAULT_SENDER_EMAIL_PROJECT || ''

/** While testing outside production every reminder goes to this address, never to real employees */
const TEST_RECIPIENT = process.env['HR_TEST_MAIL'] || 'vraj.fortius@gmail.com'

/** Uses the platform mailer; outside production the recipients are replaced by the test address */
export const sendReminderMail: TSendMail = (to, subject, html) =>
  env.NODE_ENV === 'prod'
    ? sendEmail(sender(), to, subject, html)
    : sendEmail(sender(), [TEST_RECIPIENT], `[${to.length} recipient(s)] ${subject}`, html)

export type TReportAttachment = { filename: string; content: string; contentType: string }

/** Same rule as sendReminderMail (outside production every mail goes to the test address), with files attached (base64) */
export const sendReportMail = (to: string[], subject: string, html: string, attachments: TReportAttachment[]) =>
  env.NODE_ENV === 'prod'
    ? sendEmail(sender(), to, subject, html, attachments)
    : sendEmail(sender(), [TEST_RECIPIENT], `[${to.length} recipient(s)] ${subject}`, html, attachments)
