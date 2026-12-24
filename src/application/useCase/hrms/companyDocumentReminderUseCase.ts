import { Transaction } from 'sequelize'
import dayjs from 'dayjs'
import type { TMySqlCompanyDocumentReminderRepoPort } from '@/application/port/mysql/hrms/mySqlCompanyDocumentReminderRepoPort'
import type { mySqlHrNotificationRepoPort } from '@/application/port/mysql/hrms/mySqlHrNotificationRepoPort'
import { sendHrNotification } from './hrNotificationUseCase'

export const COMPANY_DOCUMENT_EVENTS = { reviewDue: 'company.document.review_due', acknowledge: 'company.document.acknowledge_reminder' } as const
/** HR hears about a document due for review this many days ahead (and when it is late) */
export const REVIEW_REMINDER_WINDOW_DAYS = 30
/** the same reminder is not repeated inside this many days */
export const REMINDER_GAP_DAYS = 7
/** the employees who did not acknowledge a document are reminded at most this many times */
export const MAX_ACKNOWLEDGEMENT_REMINDERS = 3
const DAY = 'YYYY-MM-DD'

/** True when a reminder was never sent, or the last one is at least `gap` days old */
export const reminderIsDue = (lastOn: string | null | undefined, now: dayjs.Dayjs, gap = REMINDER_GAP_DAYS) =>
  !lastOn || now.startOf('day').diff(dayjs(lastOn).startOf('day'), 'day') >= gap

export const daysText = (reviewDate: string, now: dayjs.Dayjs) => {
  const days = dayjs(reviewDate).startOf('day').diff(now.startOf('day'), 'day')
  if (days < 0) return `${-days} day${days === -1 ? '' : 's'} overdue`
  return days === 0 ? 'due today' : `in ${days} day${days === 1 ? '' : 's'}`
}

type TDeps = {
  reminderRepo: TMySqlCompanyDocumentReminderRepoPort<Transaction>
  notificationRepo: Pick<mySqlHrNotificationRepoPort<Transaction>, 'findTemplateByEventKey' | 'findSettings' | 'findEmployeeEmails'>
}

const FOLDERS_URL = '/self-services/documents'

/**
 * B308 reminders (run by HR through the API, or by the daily job once it is switched on):
 * - HR admins of the folder's organization hear about a document due for review within 30 days (or already late),
 *   at most once every 7 days;
 * - employees who can see a folder and did not acknowledge a document that asks for it are reminded once every
 *   7 days, up to 3 times.
 */
export const companyDocumentRemindersUseCase = async (deps: TDeps, transaction: Transaction, now = dayjs(), actorId = 0) => {
  const { reminderRepo, notificationRepo } = deps
  const today = now.format(DAY)
  let reviewReminders = 0
  let acknowledgementReminders = 0

  const dueDocs = await reminderRepo.findDocumentsDueForReview(now.add(REVIEW_REMINDER_WINDOW_DAYS, 'day').format(DAY), transaction)
  for (const doc of dueDocs) {
    if (!doc.review_date || !reminderIsDue(doc.review_reminded_on, now)) continue
    const admins = await reminderRepo.findAdminIds(doc.folder.organization_id, transaction)
    if (!admins.length) continue
    await sendHrNotification(
      {
        eventKey: COMPANY_DOCUMENT_EVENTS.reviewDue,
        recipientIds: admins,
        entityId: doc.id,
        code: doc.title,
        subjectName: doc.folder.name,
        modulePath: FOLDERS_URL,
        createdBy: actorId,
        replacements: { '#Title': doc.title, '#Folder': doc.folder.name, '#ReviewDate': dayjs(doc.review_date).format('DD MMM YYYY'), '#DaysText': daysText(doc.review_date, now) },
      },
      notificationRepo,
      transaction,
    )
    await reminderRepo.markReviewReminded(doc.id, today, transaction)
    reviewReminders += 1
  }

  const ackDocs = await reminderRepo.findAcknowledgementDocuments(transaction)
  for (const doc of ackDocs) {
    const sent = doc.ack_reminder_count ?? 0
    if (sent >= MAX_ACKNOWLEDGEMENT_REMINDERS || !reminderIsDue(doc.ack_reminded_on, now)) continue
    const [audience, done] = await Promise.all([reminderRepo.findFolderAudienceIds(doc.folder, transaction), reminderRepo.findAcknowledgedIds(doc.id, transaction)])
    const acknowledged = new Set(done)
    const missing = audience.filter((id) => !acknowledged.has(id))
    if (!missing.length) continue
    await sendHrNotification(
      {
        eventKey: COMPANY_DOCUMENT_EVENTS.acknowledge,
        recipientIds: missing,
        entityId: doc.id,
        code: doc.title,
        subjectName: doc.folder.name,
        modulePath: FOLDERS_URL,
        createdBy: actorId,
        replacements: { '#Title': doc.title, '#Folder': doc.folder.name },
      },
      notificationRepo,
      transaction,
    )
    await reminderRepo.markAcknowledgementReminded(doc.id, today, sent + 1, transaction)
    acknowledgementReminders += 1
  }
  return { documents_due_for_review: dueDocs.length, review_reminders: reviewReminders, acknowledgement_documents: ackDocs.length, acknowledgement_reminders: acknowledgementReminders }
}
