import type { HrCompanyDocument } from '@/infrastructure/orm/sqlize/models/HrCompanyDocument'

export type TReminderDocument = HrCompanyDocument & { folder: { id: number; name: string; organization_id: number | null; visibility: 'everyone' | 'departments' | 'employees' } }

/** Reads and writes of the company document review and acknowledgement reminders. */
export type TMySqlCompanyDocumentReminderRepoPort<Tx> = {
  /** active documents with a review date on or before `until`, in an active folder */
  findDocumentsDueForReview: (until: string, transaction: Tx) => Promise<TReminderDocument[]>
  /** active documents that ask for an acknowledgement, in an active folder */
  findAcknowledgementDocuments: (transaction: Tx) => Promise<TReminderDocument[]>
  /** employees who may see the folder (its organization, departments or chosen employees) */
  findFolderAudienceIds: (folder: TReminderDocument['folder'], transaction: Tx) => Promise<number[]>
  findAcknowledgedIds: (documentId: number, transaction: Tx) => Promise<number[]>
  /** HRMS admins of the organization (every admin when the folder has none) */
  findAdminIds: (organizationId: number | null, transaction: Tx) => Promise<number[]>
  markReviewReminded: (documentId: number, day: string, transaction: Tx) => Promise<void>
  markAcknowledgementReminded: (documentId: number, day: string, count: number, transaction: Tx) => Promise<void>
}
