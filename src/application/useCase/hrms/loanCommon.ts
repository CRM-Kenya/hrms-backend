import { Transaction } from 'sequelize'
import { mySqlLoanRepoPort } from '@/application/port/mysql/hrms/mySqlLoanRepoPort'
import { mySqlApprovalRequestRepoPort } from '@/application/port/mysql/hrms/mySqlApprovalRequestRepoPort'
import { mySqlHrNotificationRepoPort } from '@/application/port/mysql/hrms/mySqlHrNotificationRepoPort'
import { HrLoanRequest } from '@/infrastructure/orm/sqlize/models/HrLoanRequest'
import { sendHrNotification } from './hrNotificationUseCase'

// what the loan use cases of the employee side, the booking and the repayments share

/** the module the approval workflows of a loan belong to */
export const LOAN_MODULE_CODE = 'hrms.loans.request'
/** approval of the loan request, and approval of its booking (two cycles of the same loan) */
export const LOAN_ENTITY = 'hr_loan_request'
export const LOAN_BOOKING_ENTITY = 'hr_loan_booking'

export type TLoanSelfDeps = {
  loanRepo: mySqlLoanRepoPort<Transaction>
  approvalRepo: mySqlApprovalRequestRepoPort<Transaction>
  notificationRepo: Pick<mySqlHrNotificationRepoPort<Transaction>, 'findTemplateByEventKey' | 'findSettings' | 'findEmployeeEmails'>
}

export const money = (n: number) => n.toLocaleString('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const kes = (n: number) => `KES ${money(n)}`
export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100
export const codeOf = (id: number) => `LN${String(id).padStart(6, '0')}`

/** tells the employee about their loan (in-app, and by e-mail when the event is set to) */
export const notifyEmployee = async (
  { loanRepo, notificationRepo }: TLoanSelfDeps,
  eventKey: string,
  request: HrLoanRequest,
  actorId: number,
  transaction: Transaction,
  extra: Record<string, string> = {},
) => {
  const actor = await loanRepo.findEmployeeForLoan(actorId, transaction)
  await sendHrNotification(
    {
      eventKey,
      recipientIds: [request.employee_id],
      entityId: request.id,
      code: codeOf(request.id),
      modulePath: '/self-services/loans',
      createdBy: actorId,
      replacements: { '#Code': codeOf(request.id), '#Amount': kes(Number(request.amount)), '#UserName': actor?.employee_name ?? '', ...extra },
    },
    notificationRepo,
    transaction,
  )
}
