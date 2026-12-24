import { Op, Transaction, WhereOptions } from 'sequelize'
import { mySqlHrNotificationRepoPort, TNotificationSettingWithRecipients } from '@/application/port/mysql/hrms/mySqlHrNotificationRepoPort'
import { HrNotificationSetting } from '@/infrastructure/orm/sqlize/models/HrNotificationSetting'
import { NotificationTemplates } from '@/infrastructure/orm/sqlize/models/NotificationTemplates'
import { HrAudienceTarget } from '@/infrastructure/orm/sqlize/models/HrAudienceTarget'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'

const TARGET_COLUMNS = {
  department: 'emp_department_id',
  designation: 'emp_designation_id',
  job_role: 'job_role_id',
} as const

export const MySqlHrNotificationRepository: mySqlHrNotificationRepoPort<Transaction> = {
  findTemplateByEventKey: async (eventKey: string, transaction: Transaction) => {
    return NotificationTemplates.findOne({ where: { event_key: eventKey, is_active: 1 }, transaction })
  },

  findSettings: async (eventKey: string, policyIds: number[] | null, transaction: Transaction) => {
    const settings = await HrNotificationSetting.findAll({
      where: {
        event_key: eventKey,
        is_enabled: 1,
        is_active: 1,
        ...(policyIds ? { policy_id: { [Op.in]: policyIds } } : {}),
      },
      transaction,
    })
    if (!settings.length) return []
    const recipients = await HrAudienceTarget.findAll({
      where: { owner_type: 'hr_notification_settings', purpose: 'recipient', owner_id: { [Op.in]: settings.map((s) => s.id) } },
      transaction,
    })
    return settings.map((setting) =>
      Object.assign(setting, { recipients: recipients.filter((r) => r.owner_id === setting.id) }),
    ) as TNotificationSettingWithRecipients[]
  },

  findEmployeeEmails: async (ids: number[], transaction: Transaction) => {
    if (!ids.length) return []
    const rows = await Employee.findAll({
      where: { id: { [Op.in]: ids }, is_active: 1 },
      attributes: ['id', 'employee_name', 'emp_comm_business_email', 'emp_comm_personal_email'],
      raw: true,
      transaction,
    })
    return rows
      .map((row) => ({ id: row.id, name: row.employee_name, email: (row.emp_comm_business_email || row.emp_comm_personal_email || '').trim() }))
      .filter((row) => row.email)
  },

  findEmployeesByTargets: async (targets, transaction: Transaction) => {
    if (!targets.length) return []
    const where: WhereOptions<Employee> = {
      is_active: 1,
      [Op.or]: targets.map((t) => ({ [TARGET_COLUMNS[t.target_type]]: t.target_id })),
    }
    const rows = await Employee.findAll({ where, attributes: ['id'], raw: true, transaction })
    return rows.map((r) => r.id)
  },
}
