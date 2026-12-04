import nodemailer from 'nodemailer'
import { Client } from '@microsoft/microsoft-graph-client'
import { ConfidentialClientApplication } from '@azure/msal-node'
import 'isomorphic-fetch'
import axios from 'axios'
import { env } from '@/infrastructure/env/env'
import { logEmailSend } from './emailSendLog'

// ---------------------------------------------
// Types
// ---------------------------------------------
interface EmailAttachment {
  filename: string
  content: string // can be base64 string OR URL
  contentType: string
}

interface GraphConfig {
  clientId: string
  clientSecret: string
  tenantId: string
}

type EmailService = 'mailtrap' | 'microsoft-graph'

// ---------------------------------------------
// Graph Client
// ---------------------------------------------
const getGraphClient = async (config: GraphConfig): Promise<Client> => {
  const clientApp = new ConfidentialClientApplication({
    auth: {
      clientId: config.clientId,
      clientSecret: config.clientSecret,
      authority: `https://login.microsoftonline.com/${config.tenantId}`,
    },
  })

  const clientCredentialRequest = {
    scopes: ['https://graph.microsoft.com/.default'],
  }

  const response = await clientApp.acquireTokenByClientCredential(
    clientCredentialRequest,
  )

  if (!response?.accessToken) {
    throw new Error('Failed to acquire access token for Microsoft Graph')
  }

  return Client.init({
    authProvider: (done) => {
      done(null, response.accessToken)
    },
  })
}

// ---------------------------------------------
// Attachment Normalization
// ---------------------------------------------
/**
 * Normalize attachments:
 * - If content is a URL, fetch and convert to base64
 * - If content is already base64, pass through
 */
export const normalizeAttachments = async (
  attachments: EmailAttachment[],
): Promise<EmailAttachment[]> => {
  const results: EmailAttachment[] = await Promise.all(
    attachments.map(async (file) => {
      // If content looks like a URL → fetch and convert
      if (file.content.startsWith('https')) {
        const response = await axios.get(file.content, {
          responseType: 'arraybuffer',
        })
        const base64Content = Buffer.from(response.data).toString('base64')
        return {
          filename: file.filename,
          content: base64Content,
          contentType: file.contentType,
        }
      }
      // Already base64 (from input field upload)
      return file
    }),
  )
  return results
}

// ---------------------------------------------
// Send via Microsoft Graph
// ---------------------------------------------
const sendEmailViaGraph = async (
  senderEmail: string,
  recipientEmails: string[],
  subject: string,
  emailBody: string,
  attachments: EmailAttachment[],
  config: GraphConfig,
): Promise<void> => {
  try {
    const graphClient = await getGraphClient(config)

    // Normalize attachments
    const normalized = await normalizeAttachments(attachments)

    // Convert attachments to Graph-compatible format
    const graphAttachments = normalized.map((attachment) => ({
      '@odata.type': '#microsoft.graph.fileAttachment',
      name: attachment.filename,
      contentType: attachment.contentType,
      contentBytes: attachment.content,
      isInline: false,
    }))

    // Format recipients
    const toRecipients = recipientEmails.map((email) => ({
      emailAddress: { address: email },
    }))

    // Detect HTML vs plain text
    const isHtml = /<\/?[a-z][\s\S]*>/i.test(emailBody)

    // Build message
    const message = {
      subject,
      body: {
        contentType: isHtml ? 'HTML' : 'Text',
        content: emailBody,
      },
      toRecipients,
      attachments: graphAttachments.length > 0 ? graphAttachments : undefined,
    }

    // Send
    await graphClient.api(`/users/${senderEmail}/sendMail`).post({
      message,
      saveToSentItems: true,
    })

  } catch (error) {
    console.error(' Error sending email via Microsoft Graph:', error)
    throw new Error(`Failed to send email via Microsoft Graph: ${error}`)
  }
}

// ---------------------------------------------
// Send via Mailtrap (for dev/test)
// ---------------------------------------------
export const sendEmailViaMailtrap = async (
  senderEmail: string,
  recipientEmails: string[],
  subject: string,
  emailBodyHtml: string,
  attachments: EmailAttachment[],
) => {
  const transporter = nodemailer.createTransport({
    host: 'smtp.mailtrap.io',
    port: 2525,
    auth: {
      user: env.MAILTRAP_USER,
      pass: env.MAILTRAP_PASS,
    },
  })

  // Normalize (so Mailtrap also supports URLs & base64)
  const normalized = await normalizeAttachments(attachments)

  const mailOptions = {
    from: senderEmail,
    to: recipientEmails.join(','),
    subject,
    html: emailBodyHtml,
    attachments: normalized.map((file) => ({
      filename: file.filename,
      content: Buffer.from(file.content, 'base64'),
      contentType: file.contentType,
    })),
  }

  await transporter.sendMail(mailOptions)
}

// ---------------------------------------------
// Main Email Sending Function
// ---------------------------------------------
export const sendEmail = async (
  senderEmail: string,
  recipientEmails: string[],
  subject: string,
  emailBody: string,
  attachments: EmailAttachment[] = [],
): Promise<string |void> => {
  // TESTING: the non-prod guard is commented out so mails really go out from dev. Restore before release.
  // if (env.NODE_ENV !== 'prod') {
  //   const msg = `Email service is disabled in ${env.NODE_ENV} mode. Email not sent.`
  //   console.error(msg)
  //   return msg
  // }

  const emailService: EmailService =
    (env.EMAIL_SERVICE as EmailService) || 'mailtrap'

  try {
    switch (emailService) {
      case 'microsoft-graph': {
        const graphConfig: GraphConfig = {
          clientId: env.MSAL_CLIENT_ID!,
          clientSecret: env.MSAL_CLIENT_SECRET!,
          tenantId: env.MSAL_TENANT_ID!,
        }

        if (!graphConfig.clientId || !graphConfig.clientSecret || !graphConfig.tenantId) {
          throw new Error('Missing required Microsoft Graph environment variables')
        }

        await sendEmailViaGraph(
          senderEmail,
          recipientEmails,
          subject,
          emailBody,
          attachments,
          graphConfig,
        )
        break
      }

      case 'mailtrap':
      default:
        await sendEmailViaMailtrap(
          senderEmail,
          recipientEmails,
          subject,
          emailBody,
          attachments,
        )
        break
    }

    try {
      await logEmailSend({
        senderEmail,
        recipientEmails,
        subject,
        contentStatus: 'SENT',
      })
    } catch (logError) {
      console.error('Error while writing email log:', logError)
    }
  } catch (error) {
    try {
      await logEmailSend({
        senderEmail,
        recipientEmails,
        subject,
        contentStatus: `FAILED: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      })
    } catch (logError) {
      console.error('Error while writing email log:', logError)
    }
    throw error
  }
}

// ---------------------------------------------
// HTML Email Helper
// ---------------------------------------------
export const sendHtmlEmail = async (
  senderEmail: string,
  recipientEmails: string[],
  subject: string,
  htmlBody: string,
  attachments: EmailAttachment[] = [],
): Promise<void> => {
  await sendEmail(senderEmail, recipientEmails, subject, htmlBody, attachments)
}