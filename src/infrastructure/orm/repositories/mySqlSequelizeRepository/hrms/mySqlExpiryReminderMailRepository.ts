import { Op, Transaction } from 'sequelize'
import { mySqlExpiryReminderMailRepoPort } from '@/application/port/mysql/hrms/mySqlExpiryReminderMailRepoPort'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { HrContractType } from '@/infrastructure/orm/sqlize/models/HrContractType'
import { HrExpiryReminder } from '@/infrastructure/orm/sqlize/models/HrExpiryReminder'
import { HrExpiryReminderNotification } from '@/infrastructure/orm/sqlize/models/HrExpiryReminderNotification'
import { HrExpiryReminderLog } from '@/infrastructure/orm/sqlize/models/HrExpiryReminderLog'
import { listHrAdminIds } from './hrAdminAccess'

const email = (e: Employee) => e.emp_comm_business_email || e.emp_comm_personal_email || null
const person = (e: Employee) => ({
  id: e.id,
  name: e.employee_name,
  email: email(e),
  supervisor_id: e.emp_direct_supervisor_name_id ?? null,
})
const PERSON_ATTRS = ['id', 'employee_name', 'emp_comm_business_email', 'emp_comm_personal_email', 'emp_direct_supervisor_name_id']

export const MySqlExpiryReminderMailRepository: mySqlExpiryReminderMailRepoPort<Transaction> = {
  listActiveReminders: async (transaction) => {
    const reminders = await HrExpiryReminder.findAll({
      where: { is_active: 1 },
      include: [{ model: HrExpiryReminderNotification, as: 'notifications' }],
      transaction,
    })
    const types = reminders.length
      ? await HrContractType.findAll({ where: { id: reminders.map((r) => r.contract_type_id) }, transaction })
      : []
    const byId = new Map(types.map((t) => [t.id, t]))
    return reminders
      .filter((r) => byId.has(r.contract_type_id))
      .map((reminder) => {
        const type = byId.get(reminder.contract_type_id)!
        return { reminder, typeTitle: type.title, typeHasEndDate: Number(type.has_end_date) === 1 }
      })
  },

  findExpiring: async (endDate, typeTitle, transaction) => {
    const rows = await Employee.findAll({
      where: {
        is_active: 1,
        contract_end_date: endDate,
        [Op.or]: [{ emp_contract_type: typeTitle.toLowerCase() }, { emp_contract_type: 'temporary' }],
      },
      attributes: [...PERSON_ATTRS, 'code', 'emp_contract_type', 'contract_end_date'],
      transaction,
    })
    return rows.map((e) => ({
      ...person(e),
      code: e.code,
      contract_type: e.emp_contract_type ?? null,
      contract_end_date: String(e.contract_end_date).slice(0, 10),
    }))
  },

  getPeople: async (ids, transaction) => {
    if (!ids.length) return []
    const rows = await Employee.findAll({ where: { id: { [Op.in]: ids } }, attributes: PERSON_ATTRS, transaction })
    return rows.map(person)
  },

  listHrAdmins: async (transaction) => {
    const ids = await listHrAdminIds(transaction)
    if (!ids.length) return []
    const rows = await Employee.findAll({ where: { id: { [Op.in]: ids } }, attributes: PERSON_ATTRS, transaction })
    return rows.map(person)
  },

  alreadySent: async (notificationId, dedupeKeys, transaction) => {
    if (!dedupeKeys.length) return new Set()
    const rows = await HrExpiryReminderLog.findAll({
      where: { notification_id: notificationId, dedupe_key: { [Op.in]: dedupeKeys }, status: 'sent' },
      attributes: ['dedupe_key'],
      raw: true,
      transaction,
    })
    return new Set(rows.map((r) => r.dedupe_key))
  },

  logSend: async (row, transaction) => {
    const existing = await HrExpiryReminderLog.findOne({
      where: { notification_id: row.notification_id, dedupe_key: row.dedupe_key },
      transaction,
    })
    const data = { ...row, error: row.error?.slice(0, 500) ?? null }
    if (existing) await existing.update(data, { transaction })
    else await HrExpiryReminderLog.create(data as never, { transaction })
  },
}
