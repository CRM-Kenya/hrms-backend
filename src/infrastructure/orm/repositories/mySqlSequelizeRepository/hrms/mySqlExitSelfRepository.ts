import { Op, Transaction } from 'sequelize'
import { mySqlExitSelfRepoPort } from '@/application/port/mysql/hrms/mySqlExitSelfRepoPort'
import { AssignHrAttachment } from '@/infrastructure/orm/sqlize/models/AssignHrAttachment'
import { ExitActivity } from '@/infrastructure/orm/sqlize/models/ExitActivity'
import { ExitActivityDependency } from '@/infrastructure/orm/sqlize/models/ExitActivityDependency'
import { ExitRequest } from '@/infrastructure/orm/sqlize/models/ExitRequest'
import { ExitRequestActivity } from '@/infrastructure/orm/sqlize/models/ExitRequestActivity'
import { ExitRequestReason } from '@/infrastructure/orm/sqlize/models/ExitRequestReason'
import { MExitReason } from '@/infrastructure/orm/sqlize/models/MExitReason'
import { MSeparationMaster } from '@/infrastructure/orm/sqlize/models/MSeparationMaster'

export const MySqlExitSelfRepository: mySqlExitSelfRepoPort<Transaction> = {
  findMyApplications: (employeeId, transaction) =>
    ExitRequest.findAll({
      where: { employee_id: employeeId, initiator_type: 'employee' },
      include: [
        { model: MSeparationMaster, as: 'exit_mode', attributes: ['id', 'name'] },
        { model: ExitRequestReason, as: 'exit_request_reasons', include: [{ model: MExitReason, as: 'exit_reason', attributes: ['id', 'name'] }] },
      ],
      order: [['id', 'DESC']],
      transaction,
    }),

  findMyApplication: (id, employeeId, transaction) => ExitRequest.findOne({ where: { id, employee_id: employeeId, initiator_type: 'employee' }, transaction }),

  findAttachments: (entityType, entityIds, purpose, transaction) =>
    entityIds.length
      ? AssignHrAttachment.findAll({ where: { entity_type: entityType, entity_id: { [Op.in]: entityIds }, attachment_purpose: purpose }, order: [['id', 'DESC']], transaction })
      : Promise.resolve([]),

  createAttachment: async (data, transaction) => {
    await AssignHrAttachment.create(data as never, { transaction })
  },

  findMyTasks: (assigneeId, closedRequestStatuses, transaction) =>
    ExitRequestActivity.findAll({
      where: { assignee_id: assigneeId },
      include: [
        { model: ExitRequest, as: 'exit_request', where: { status: { [Op.notIn]: closedRequestStatuses } }, required: true },
        { model: ExitActivity, as: 'exit_activity', required: true },
      ],
      order: [['due_date', 'ASC'], ['id', 'ASC']],
      transaction,
    }),

  findMyTask: (id, assigneeId, transaction) =>
    ExitRequestActivity.findOne({
      where: { id, assignee_id: assigneeId },
      include: [
        { model: ExitRequest, as: 'exit_request' },
        { model: ExitActivity, as: 'exit_activity' },
      ],
      transaction,
    }),

  findDependencyIds: async (activityId, transaction) => {
    const rows = await ExitActivityDependency.findAll({ where: { exit_activity_id: activityId }, transaction })
    return rows.map((d) => d.depends_on_activity_id)
  },

  countUnfinishedTasks: (exitRequestId, activityIds, finishedStatuses, transaction) =>
    ExitRequestActivity.count({
      where: { exit_request_id: exitRequestId, exit_activity_id: { [Op.in]: activityIds }, status: { [Op.notIn]: finishedStatuses } },
      transaction,
    }),
}
