import { Op, Transaction, WhereOptions } from 'sequelize'
import { mySqlEmployeeCreateBulkRepoPort } from '@/application/port/mysql/hrms/mySqlEmployeeCreateBulkRepoPort'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { MJobRoles } from '@/infrastructure/orm/sqlize/models/MJobRoles'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { MOffices } from '@/infrastructure/orm/sqlize/models/MOffices'

export const MySqlEmployeeCreateBulkRepository: mySqlEmployeeCreateBulkRepoPort<Transaction> =
  {
    findExisting: (codes, emails, transaction) => {
      const or: WhereOptions[] = []
      if (codes.length) or.push({ code: { [Op.in]: codes } })
      if (emails.length)
        or.push({ emp_comm_business_email: { [Op.in]: emails } })
      if (!or.length) return Promise.resolve([])
      return Employee.findAll({
        where: { [Op.or]: or },
        attributes: ['code', 'emp_comm_business_email'],
        transaction,
      })
    },
    listJobRoles: (transaction) =>
      MJobRoles.findAll({ where: { is_active: 1 }, transaction }),
    listDepartments: (transaction) =>
      Department.findAll({ where: { is_active: 1 }, transaction }),
    listOffices: (transaction) =>
      MOffices.findAll({ where: { is_active: 1 }, transaction }),
    createEmployee: async (data, transaction) => {
      await Employee.create(data as never, { transaction })
    },
  }
