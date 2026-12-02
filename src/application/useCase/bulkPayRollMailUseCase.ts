import { PostApiV1SendEmailPayslipBulkBody } from '@/domain/types/models/api.schemas'
import { MySqlSendEmailRepoPort } from '../port/mysql/mySqlSendEmailRepoPort'
import { MySqlEmpPayRollRepoPort } from '../port/mysql/mySqlEmpPayRollRepoPort'
import { Transaction } from 'sequelize'
import { sendEmail } from '../utils/common/mailer'
import html_to_pdf from 'html-pdf-node'
import axios from 'axios'
import fs from 'fs'
import { payrollHtml } from '../utils/common/payRolleHtml'
import { applyPayslipReplacements } from '../utils/common/payRollKeyReplacement'

export const bulkPayRollMailUseCase = async (
  input: PostApiV1SendEmailPayslipBulkBody,
  sendMailRepo: MySqlSendEmailRepoPort<Transaction>,
  payRollRepo: MySqlEmpPayRollRepoPort<Transaction>,
  transaction: Transaction,
) => {
  // Step 1: fetch all payrolls for the given month
  const payrolls = await payRollRepo.getAllEmployeesPayRolls(
    input.payroll_month,
    transaction,
  )
  if (!payrolls?.length) {
    return { success: false, message: 'No payrolls found for given month' }
  }

  const results: any[] = []

  // Step 2: loop through payrolls
  for (const payroll of payrolls) {
    try {
      // fetch sender email
      const senderEmail = await sendMailRepo.getEmailByEmpId(
        input.send_by!,
        transaction,
      )
      // fetch employee email
      const employeeEmail = await sendMailRepo.getEmailByEmpId(
        payroll.employee_id,
        transaction,
      )
      if (!employeeEmail) {
        results.push({
          payrollId: payroll.id,
          employeeId: payroll.employee_id,
          success: false,
          message: 'Employee email not found',
        })
        continue
      }

      // fetch payroll details for replacements
      const payrollData = await payRollRepo.getSinglePayRolls(
        payroll.id,
        transaction,
      )
      if (!payrollData) {
        results.push({
          payrollId: payroll.id,
          employeeId: payroll.employee_id,
          success: false,
          message: 'Payroll details not found',
        })
        continue
      }

      const emailBody = applyPayslipReplacements(payrollHtml, payrollData)

      // generate PDF
      const file = { content: emailBody }
      const options = { format: 'A4' }

      const pdfBuffer: Buffer = await new Promise((resolve, reject) => {
        html_to_pdf.generatePdf(
          file,
          options,
          (err: Error | null, pdf: Buffer) => {
            if (err) {
              return reject(err)
            }
            resolve(pdf)
          },
        )
      })

      // attachments
      let templateAttachments: {
        filename: string
        content: any
        contentType: string
      }[] = []

      if (input.template_id && input.template_id.length > 0) {
        const attachmentsFromDB = await sendMailRepo.getAttachmentsByIds(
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

      // push payroll PDF
      templateAttachments.push({
        filename: `PayRoll_${payrollData.employee.code}_${payrollData.effective_month}.pdf`,
        content: pdfBuffer.toString('base64'),
        contentType: 'application/pdf',
      })

      const emailResult = await sendEmail(
        senderEmail ?? '',
        [employeeEmail],
        input.subject,
        input.email,
        templateAttachments,
      )

      if (typeof emailResult === 'string') {
        results.push({
          payrollId: payroll.id,
          employeeId: payroll.employee_id,
          success: false,
          message: emailResult, // dev/test disabled msg or error
        })
      } else {
        results.push({
          payrollId: payroll.id,
          employeeId: payroll.employee_id,
          success: true,
          message: 'Email sent successfully',
        })
      }
    } catch (err: any) {
      results.push({
        payrollId: payroll.id,
        employeeId: payroll.employee_id,
        success: false,
        message: err.message || 'Failed to send email',
      })
    }
  }

  return { success: true, message: 'Bulk payroll emails processed', results }
}
