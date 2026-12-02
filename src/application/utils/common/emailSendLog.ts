import { Transaction } from 'sequelize'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { EmailSendLogs } from '@/infrastructure/orm/sqlize/models/EmailSendLogs'

type LogEmailSendInput = {
  senderEmail: string
  recipientEmails: string[]
  subject: string
  contentStatus: string
  transaction?: Transaction
}

export const logEmailSend = async ({
  senderEmail,
  recipientEmails,
  subject,
  contentStatus,
  transaction,
}: LogEmailSendInput): Promise<void> => {
  const sender = await Employee.findOne({
    where: { emp_comm_business_email: senderEmail },
    attributes: ['id'],
    transaction,
  })

  const senderId = sender?.id ?? 1

  await EmailSendLogs.create(
    {
      send_by: senderId,
      received_by: recipientEmails.join(', '),
      subject,
      content_status: contentStatus,
      created_by: senderId,
      updated_by: senderId,
    },
    { transaction },
  )
}
