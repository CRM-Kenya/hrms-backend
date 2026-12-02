import { PostApiV1SendEmailPayrollConformationBody, PostApiV1SendEmailPayslipBody } from '@/domain/types/models/api.schemas'
import { MySqlSendEmailRepoPort } from '../port/mysql/mySqlSendEmailRepoPort'
import { Transaction } from 'sequelize'
import { sendEmail } from '../utils/common/mailer'
import { MySqlEmpPayRollRepoPort } from '../port/mysql/mySqlEmpPayRollRepoPort'
import html_to_pdf from 'html-pdf-node'
import axios from 'axios'
import fs from 'fs'
import { payrollHtml } from '../utils/common/payRolleHtml'
import { applyPayslipReplacements } from '../utils/common/payRollKeyReplacement'

export const payRollMailUseCase = async (
  input: PostApiV1SendEmailPayslipBody,
  sendMailSalesLeadRepo: MySqlSendEmailRepoPort<Transaction>,
  payRollRepo: MySqlEmpPayRollRepoPort<Transaction>,
  transaction: Transaction,
) => {
  const senderEmail = await sendMailSalesLeadRepo.getEmailByEmpId(
    input.send_by!,
    transaction,
  )
  const payrollData = await payRollRepo.getSinglePayRolls(
    input.payroll_id,
    transaction,
  )

  if (!payrollData) {
    return { success: false, message: 'PayRoll not found' }
  }

  const recipientEmails =
    input.emp_emails?.map((email) => email?.trim()).filter(Boolean) || []

  const emailBody = applyPayslipReplacements(payrollHtml, payrollData)

  // ✅ Step 2: Generate PDF
  const file = { content: emailBody }
  const options = { format: 'A4' }

  let pdfBuffer: Buffer
  try {
    pdfBuffer = await new Promise((resolve, reject) => {
      html_to_pdf.generatePdf(
        file,
        options,
        (err: Error | null, pdf: Buffer) => {
          if (err) {
            return reject(
              new Error(`Failed to generate PDF: ${err.message || err}`),
            )
          }
          resolve(pdf)
        },
      )
    })
  } catch (err: any) {
    console.error('PDF generation error:', err)
    return {
      success: false,
      message: 'Failed to generate PDF for invoice. Please try again later.',
    }
  }

  // ✅ Step 3: Collect attachments
  let templateAttachments: {
    filename: string
    content: any
    contentType: string
  }[] = []

  if (input.template_id && input.template_id.length > 0) {
    const attachmentsFromDB = await sendMailSalesLeadRepo.getAttachmentsByIds(
      input.template_id,
      transaction,
    )

    templateAttachments = await Promise.all(
      attachmentsFromDB.map(async (file) => {
        let fileBuffer: Buffer

        if (file.path.startsWith('http')) {
          const res = await axios.get(file.path, {
            responseType: 'arraybuffer',
          })
          fileBuffer = Buffer.from(res.data)
        } else {
          fileBuffer = fs.readFileSync(file.path)
        }

        return {
          filename: file.name,
          content: fileBuffer.toString('base64'),
          contentType: file.content_type ?? 'application/octet-stream',
        }
      }),
    )
  }

  // ✅ Step 4: Push invoice PDF
  templateAttachments.push({
    filename: `PayRoll_${payrollData.employee.code}_${payrollData.effective_month}.pdf`,
    content: pdfBuffer.toString('base64'),
    contentType: 'application/pdf',
  })

  // ✅ Step 5: Send Email
  const emailResult = await sendEmail(
    senderEmail ?? '',
    recipientEmails,
    input.subject,
    input.email,
    templateAttachments,
  )

  if (typeof emailResult === 'string') {
    return { success: false, message: emailResult } // treat as failure (dev mode / disabled)
  } else {
    return { success: true, message: 'Email Sent Successfully' }
  }
}

export const payrollConformationMailUseCase = async (
  input: PostApiV1SendEmailPayrollConformationBody,
  sendMailSalesLeadRepo: MySqlSendEmailRepoPort<Transaction>,
  transaction: Transaction,
) => {

  const recipientEmails =
    input.employee_emails?.map((email) => email?.trim()).filter(Boolean) || []

  let templateAttachments: {
    filename: string
    content: string
    contentType: string
  }[] = []

  if (input.template_id && input.template_id.length > 0) {
    const attachmentsFromDB = await sendMailSalesLeadRepo.getAttachmentsByIds(
      input.template_id,
      transaction,
    )

    templateAttachments = attachmentsFromDB.map((file) => ({
      filename: file.name,
      content: file.path,
      contentType: file.content_type ?? 'application/octet-stream',
    }))
  }
  const emailResult = await sendEmail(
    input.sender_mail,
    recipientEmails,
    input.subject,
    input.email,
    templateAttachments || [],
  )

  if (typeof emailResult === 'string') {
    return { success: false, message: emailResult } // treat as failure (dev mode / disabled)
  } else {
    return { success: true, message: 'Email Sent Successfully' }
  }
}