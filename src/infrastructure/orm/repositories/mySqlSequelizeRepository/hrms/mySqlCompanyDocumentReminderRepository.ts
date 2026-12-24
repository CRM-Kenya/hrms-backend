import { Transaction } from 'sequelize'
import type { TMySqlCompanyDocumentReminderRepoPort, TReminderDocument } from '@/application/port/mysql/hrms/mySqlCompanyDocumentReminderRepoPort'
import { HrCompanyDocument } from '../../../sqlize/models/HrCompanyDocument'
import { HrCompanyDocumentAck } from '../../../sqlize/models/HrCompanyDocumentAck'
import { HrCompanyFolder } from '../../../sqlize/models/HrCompanyFolder'
import { HrCompanyFolderTarget } from '../../../sqlize/models/HrCompanyFolderTarget'
import { Employee } from '../../../sqlize/models/Employee'
import { listHrAdminIds } from './hrAdminAccess'
import { Op } from 'sequelize'

const withFolder = [{ model: HrCompanyFolder, as: 'folder', where: { is_active: 1 }, attributes: ['id', 'name', 'organization_id', 'visibility'] }]

export const MySqlCompanyDocumentReminderRepository: TMySqlCompanyDocumentReminderRepoPort<Transaction> = {
  findDocumentsDueForReview: async (until, transaction) =>
    (await HrCompanyDocument.findAll({ where: { is_active: 1, review_date: { [Op.lte]: until } }, include: withFolder, order: [['review_date', 'ASC']], transaction })) as TReminderDocument[],

  findAcknowledgementDocuments: async (transaction) =>
    (await HrCompanyDocument.findAll({ where: { is_active: 1, requires_acknowledgement: 1 }, include: withFolder, order: [['id', 'ASC']], transaction })) as TReminderDocument[],

  findFolderAudienceIds: async (folder, transaction) => {
    const where: Record<string, unknown> = { is_active: 1 }
    if (folder.organization_id) where['emp_doc_sponsor_id'] = folder.organization_id
    if (folder.visibility !== 'everyone') {
      const targets = await HrCompanyFolderTarget.findAll({ where: { folder_id: folder.id }, raw: true, transaction })
      if (folder.visibility === 'departments') where['emp_department_id'] = targets.filter((t) => t.target_type === 'department').map((t) => t.target_id)
      else where['id'] = targets.filter((t) => t.target_type === 'employee').map((t) => t.target_id)
    }
    const rows = await Employee.findAll({ where, attributes: ['id'], raw: true, transaction })
    return rows.map((r) => Number(r.id))
  },

  findAcknowledgedIds: async (documentId, transaction) => {
    const rows = await HrCompanyDocumentAck.findAll({ where: { document_id: documentId }, attributes: ['employee_id'], raw: true, transaction })
    return rows.map((r) => Number(r.employee_id))
  },

  findAdminIds: (organizationId, transaction) => listHrAdminIds(transaction, organizationId ?? undefined),

  markReviewReminded: async (documentId, day, transaction) => {
    await HrCompanyDocument.update({ review_reminded_on: day } as never, { where: { id: documentId }, silent: true, transaction })
  },

  markAcknowledgementReminded: async (documentId, day, count, transaction) => {
    await HrCompanyDocument.update({ ack_reminded_on: day, ack_reminder_count: count } as never, { where: { id: documentId }, silent: true, transaction })
  },
}
