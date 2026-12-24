import { Op, Transaction, WhereOptions } from 'sequelize'
import { mySqlExitTaskRepoPort } from '@/application/port/mysql/hrms/mySqlExitTaskRepoPort'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { ExitActivity } from '@/infrastructure/orm/sqlize/models/ExitActivity'
import { ExitRequest } from '@/infrastructure/orm/sqlize/models/ExitRequest'
import { ExitRequestActivity } from '@/infrastructure/orm/sqlize/models/ExitRequestActivity'

export const MySqlExitTaskRepository: mySqlExitTaskRepoPort<Transaction> = {
  findTasksToRemind: (openStatuses, runningRequestStatuses, transaction) =>
    ExitRequestActivity.findAll({
      where: { status: { [Op.in]: openStatuses }, due_date: { [Op.ne]: null } } as never,
      include: [
        { model: ExitRequest, as: 'exit_request', required: true, where: { status: { [Op.in]: runningRequestStatuses } } },
        { model: ExitActivity, as: 'exit_activity', required: true, where: { is_active: 1, reminder_enabled: 1 } },
      ],
      order: [['id', 'ASC']],
      transaction,
    }),

  findEmployeeNames: (ids, transaction) =>
    Employee.findAll({ where: { id: { [Op.in]: ids } }, attributes: ['id', 'employee_name'], transaction, orgScopeOff: true } as never) as unknown as ReturnType<
      typeof MySqlExitTaskRepository.findEmployeeNames
    >,

  updateTask: async (task, patch, transaction) => {
    await task.update(patch, { transaction })
  },

  listTasks: (filter, closedRequestStatuses, paging, transaction) => {
    const and: WhereOptions[] = filter.statusIn.map((list) => ({ status: { [Op.in]: list } }))
    if (filter.dueBefore) and.push({ due_date: { [Op.lt]: filter.dueBefore } })
    if (filter.assigneeId) and.push({ assignee_id: filter.assigneeId })
    const name = filter.search
    return ExitRequestActivity.findAndCountAll({
      where: { [Op.and]: and },
      include: [
        {
          model: ExitRequest,
          as: 'exit_request',
          required: true,
          where: { status: { [Op.notIn]: closedRequestStatuses } },
          include: [
            {
              model: Employee,
              as: 'employee',
              attributes: ['id', 'code', 'employee_name'],
              required: Boolean(name),
              ...(name ? { where: { [Op.or]: [{ employee_name: { [Op.like]: `%${name}%` } }, { code: { [Op.like]: `%${name}%` } }] } } : {}),
            },
          ],
        },
        { model: ExitActivity, as: 'exit_activity', required: true },
      ],
      order: [['due_date', 'ASC'], ['id', 'ASC']],
      offset: (paging.page - 1) * paging.pageSize,
      limit: paging.pageSize,
      distinct: true,
      transaction,
    })
  },

  countTasks: (filter, closedRequestStatuses, transaction) => {
    const extra: WhereOptions[] = []
    if (filter.statusIn) extra.push({ status: { [Op.in]: filter.statusIn } })
    if (filter.dueBefore) extra.push({ due_date: { [Op.lt]: filter.dueBefore } })
    return ExitRequestActivity.count({
      where: { [Op.and]: [{ '$exit_request.status$': { [Op.notIn]: closedRequestStatuses } }, ...extra] },
      include: [{ model: ExitRequest, as: 'exit_request', attributes: [], required: true }],
      transaction,
    })
  },

  findTask: (id, transaction) => ExitRequestActivity.findOne({ where: { id }, include: [{ model: ExitRequest, as: 'exit_request' }], transaction }),

  employeeExists: async (id, transaction) => Boolean(await Employee.findOne({ where: { id }, attributes: ['id'], transaction })),
}
