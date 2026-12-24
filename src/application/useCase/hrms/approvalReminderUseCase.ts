import { Transaction } from 'sequelize'
import { collectDueReminders } from './approvalEngine'
import { sendHrNotification } from './hrNotificationUseCase'
import { mySqlApprovalRequestRepoPort } from '@/application/port/mysql/hrms/mySqlApprovalRequestRepoPort'
import { mySqlHrNotificationRepoPort } from '@/application/port/mysql/hrms/mySqlHrNotificationRepoPort'

/** Approvals of these modules are reminded here; leave requests have their own reminder in the leave job */
export const REMINDER_ENTITY_TYPES: Record<string, string> = {
  hr_generated_letter: 'letter',
  employee_confirmation_request: 'confirmation',
  employee_contract_request: 'contract',
  employee_redeployment_request: 'redeployment',
  requisition_requests: 'requisition',
  exit_request: 'exit',
  employee_promotion: 'promotion',
  onboarding_applicant: 'onboarding',
  leave_plans: 'leave plan',
  hr_loan_request: 'loan',
}

export const APPROVAL_REMINDER_EVENT = 'approval.reminder'

/**
 * B104 approval reminders: the pending approver of every request whose workflow has reminders switched on gets an
 * in-app notification and an e-mail (daily or weekly, at the reminder time of the workflow). The count of reminders
 * is kept on the step, so a step is never reminded twice in the same period.
 */
export const approvalRemindersUseCase = async (
  deps: {
    approvalRepo: mySqlApprovalRequestRepoPort<Transaction>
    notificationRepo: Pick<mySqlHrNotificationRepoPort<Transaction>, 'findTemplateByEventKey' | 'findSettings' | 'findEmployeeEmails'>
  },
  transaction: Transaction,
  now = new Date(),
) => {
  const due = await collectDueReminders(Object.keys(REMINDER_ENTITY_TYPES), deps.approvalRepo, transaction, now)
  let sent = 0
  for (const step of due) {
    const request = step.approval_request
    const requester = await deps.approvalRepo.getEmployee(request.requester_id, transaction)
    const result = await sendHrNotification(
      {
        eventKey: APPROVAL_REMINDER_EVENT,
        recipientIds: [step.approver_id],
        entityId: request.entity_id,
        subjectName: requester?.employee_name,
        modulePath: '/hrms/approvals/requests',
        createdBy: request.requester_id,
        actionLabel: 'Review request',
        replacements: {
          '#RequestType': REMINDER_ENTITY_TYPES[request.entity_type] ?? 'approval',
          '#RequestedBy': requester?.employee_name ?? 'an employee',
          '#Reminder': step.reminder_count + 1,
        },
      },
      deps.notificationRepo,
      transaction,
    )
    if (result.sent) sent++
  }
  return { success: true, due: due.length, sent }
}
