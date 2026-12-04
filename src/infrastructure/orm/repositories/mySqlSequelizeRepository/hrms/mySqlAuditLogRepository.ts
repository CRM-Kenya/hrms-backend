import { Op, Transaction } from 'sequelize'
import {
  mySqlAuditLogRepoPort,
  TAuditLogFind,
} from '@/application/port/mysql/hrms/mySqlAuditLogRepoPort'
import { HrAuditLog } from '@/infrastructure/orm/sqlize/models/HrAuditLog'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { Designation } from '@/infrastructure/orm/sqlize/models/Designation'

const PERSON = ['id', 'code', 'employee_name', 'profile_image']
const withDesignation = (as: 'initiator' | 'subject') => ({
  model: Employee,
  as,
  attributes: PERSON,
  required: false,
  include: [{ model: Designation, as: 'empDesignation', attributes: ['id', 'name'], required: false }],
})

export const MySqlAuditLogRepository: mySqlAuditLogRepoPort<Transaction> = {
  list: (options: TAuditLogFind, transaction: Transaction) =>
    HrAuditLog.findAndCountAll({
      ...options,
      order: [['id', 'DESC']],
      include: [withDesignation('initiator'), withDesignation('subject')],
      distinct: true,
      transaction,
    }),
  findEmployeeIds: async (search: string, transaction: Transaction) => {
    const rows = await Employee.findAll({
      where: {
        [Op.or]: [
          { employee_name: { [Op.like]: `%${search}%` } },
          { code: { [Op.like]: `%${search}%` } },
        ],
      },
      attributes: ['id'],
      limit: 500,
      raw: true,
      transaction,
    })
    return rows.map((r) => Number(r.id))
  },
  distinctActions: (transaction: Transaction) =>
    HrAuditLog.findAll({
      attributes: ['module', 'action'],
      group: ['module', 'action'],
      order: [['module', 'ASC'], ['action', 'ASC']],
      raw: true,
      transaction,
    }) as unknown as Promise<{ module: string; action: string }[]>,
}
