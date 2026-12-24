import { fn, col, where, Op, Transaction } from 'sequelize'
import dayjs from 'dayjs'
import { mySqlCelebrationRepoPort, TCelebrant } from '@/application/port/mysql/hrms/mySqlCelebrationRepoPort'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { Notifications } from '@/infrastructure/orm/sqlize/models/Notifications'
import { NotificationTemplates } from '@/infrastructure/orm/sqlize/models/NotificationTemplates'

const celebrant = (row: Employee): TCelebrant => ({
  id: row.id,
  name: row.employee_name,
  supervisor_id: row.emp_direct_supervisor_name_id ?? null,
  department_id: row.emp_department_id ?? null,
  join_date: row.emp_join_date ? dayjs(row.emp_join_date).format('YYYY-MM-DD') : null,
})

const onDay = (column: string, month: number, day: number) => [where(fn('MONTH', col(column)), month), where(fn('DAY', col(column)), day)]

export const MySqlCelebrationRepository: mySqlCelebrationRepoPort<Transaction> = {
  findBirthdays: async (month, day, transaction) => {
    const rows = await Employee.findAll({
      where: { is_active: 1, [Op.and]: [{ emp_per_dob: { [Op.not]: null } }, ...onDay('emp_per_dob', month, day)] },
      attributes: ['id', 'employee_name', 'emp_direct_supervisor_name_id', 'emp_department_id', 'emp_join_date'],
      order: [['id', 'ASC']],
      transaction,
    })
    return rows.map(celebrant)
  },

  findAnniversaries: async (month, day, beforeYear, transaction) => {
    const rows = await Employee.findAll({
      where: { is_active: 1, [Op.and]: [{ emp_join_date: { [Op.not]: null } }, ...onDay('emp_join_date', month, day), where(fn('YEAR', col('emp_join_date')), { [Op.lt]: beforeYear })] },
      attributes: ['id', 'employee_name', 'emp_direct_supervisor_name_id', 'emp_department_id', 'emp_join_date'],
      order: [['id', 'ASC']],
      transaction,
    })
    return rows.map(celebrant)
  },

  wasNotifiedSince: async (eventKey, employeeId, since, transaction) => {
    const template = await NotificationTemplates.findOne({ where: { event_key: eventKey }, attributes: ['id'], transaction })
    if (!template) return false
    const count = await Notifications.count({ where: { template_id: template.id, entity_id: employeeId, created_at: { [Op.gte]: since } }, transaction })
    return count > 0
  },
}
