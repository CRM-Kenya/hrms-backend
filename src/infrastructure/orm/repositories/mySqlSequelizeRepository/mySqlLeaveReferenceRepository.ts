import { Transaction } from 'sequelize'
import { deleteFileFromS3 } from '@/application/utils/common/uploadsFiles'
import { sequelize } from '@/infrastructure/orm/sqlize'
import { MLeaveRequestType } from '@/infrastructure/orm/sqlize/models/MLeaveRequestType'
import { LeaveEntitlements } from '@/infrastructure/orm/sqlize/models/LeaveEntitlements'
import { LeaveRequest } from '@/infrastructure/orm/sqlize/models/LeaveRequest'
import { AssignLeavePlanAttachment } from '@/infrastructure/orm/sqlize/models/AssignLeavePlanAttachment'
import { AssignLeaveRequestAttachment } from '@/infrastructure/orm/sqlize/models/AssignLeaveRequestAttachment'

type Body = Record<string, unknown>

/** Leave request type master (m_leave_request_type) with its leave entitlements. */
export const mySqlLeaveRequestTypeRepository = {
  create: async (input: Body, transaction: Transaction) => {
    await MLeaveRequestType.create({ ...input } as never, { transaction })
  },

  edit: async (id: number, input: Body, transaction: Transaction) => {
    const request = await MLeaveRequestType.findOne({ where: { id }, transaction })
    if (request) await MLeaveRequestType.update({ ...input } as never, { where: { id }, transaction })
    else await MLeaveRequestType.create({ ...input } as never, { transaction })
  },

  list: async (options: object) => {
    const request = await MLeaveRequestType.findAndCountAll(options)
    const entitlements = await LeaveEntitlements.findAll({
      where: { leave_type_id: request.rows.map((row) => row.id) },
    })
    const byType = new Map<number, LeaveEntitlements[]>()
    entitlements.forEach((entitlement) => {
      const list = byType.get(entitlement.leave_type_id) ?? []
      list.push(entitlement)
      byType.set(entitlement.leave_type_id, list)
    })
    request.rows.forEach((row) => {
      if (byType.has(row.id)) row.dataValues.leaveEntitlements = byType.get(row.id)
    })
    return request
  },

  getSingle: async (id: number, include: never[], transaction: Transaction) => {
    const data = await MLeaveRequestType.findByPk(id, { include, transaction })
    const leaveEntitlements = await LeaveEntitlements.findAll({ where: { leave_type_id: id }, transaction })
    if (data) data.dataValues.leaveEntitlements = leaveEntitlements
    return data
  },
}

/** Leave attachments (uploads/leave-plans/:id, uploads/leave-request/:id). */
export const mySqlLeaveAttachmentRepository = {
  getLeavePlanFiles: (leave_plan_id: number, transaction: Transaction) =>
    AssignLeavePlanAttachment.findAll({ where: { leave_plan_id }, transaction }),

  getLeaveReqFiles: (leave_request_id: number, transaction: Transaction) =>
    AssignLeaveRequestAttachment.findAll({ where: { leave_request_id }, transaction }),
}

const attachmentModels = {
  leavePlan: AssignLeavePlanAttachment,
  leaveRequest: AssignLeaveRequestAttachment,
} as const

/** uploads/delete/:id?modelName=leavePlan|leaveRequest - removes the S3 object and the attachment row. */
export const deleteLeaveAttachment = async (id: number, modelName: string, transaction: Transaction) => {
  const Model = attachmentModels[modelName as keyof typeof attachmentModels]
  if (!Model) return { success: false, message: 'Invalid model name' }
  const record = await (Model as typeof AssignLeavePlanAttachment).findOne({ where: { id }, transaction })
  if (!record) return { success: false, message: 'Not found with this id' }
  await deleteFileFromS3(record.path)
  await record.destroy({ transaction })
  return { success: true, message: 'Attachment deleted successfully' }
}

/** Leave totals for the self service dashboard (projects/total-leave-counts). */
export const mySqlLeaveCountsRepository = {
  leaveCounts: async (transaction: Transaction, emp_id?: number) => {
    const entitled = async (leave_type_id: number) => {
      const row = await LeaveEntitlements.findOne({
        attributes: [[sequelize.fn('SUM', sequelize.col('days')), 'total']],
        where: { leave_type_id },
        transaction,
      })
      return Number(row?.get('total') ?? 0)
    }
    const used = async (req_type_id: number) => {
      const row = await LeaveRequest.findOne({
        attributes: [[sequelize.fn('SUM', sequelize.col('total_days')), 'total']],
        where: { status_id: 3, req_type_id, emp_id },
        transaction,
      })
      return Number(row?.get('total') ?? 0)
    }
    return {
      annualLeave: await entitled(1),
      medicalLeave: await entitled(3),
      annualLeaveUse: await used(1),
      medicalLeaveUse: await used(3),
    }
  },
}
