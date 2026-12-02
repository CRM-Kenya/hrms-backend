import { Op, Transaction } from 'sequelize'
import {
  mySqlEmployeeContractRepoPort,
  TEmployeeContractUpdate,
} from '@/application/port/mysql/hrms/mySqlEmployeeContractRepoPort'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'

export const MySqlEmployeeContractRepository: mySqlEmployeeContractRepoPort<Transaction> = {
  findByCodes: async (codes: string[], transaction: Transaction) => {
    if (!codes.length) return []
    return Employee.findAll({
      where: { code: { [Op.in]: codes } },
      attributes: ['id', 'code', 'employee_name'],
      transaction,
    })
  },

  updateContract: async (id: number, input: TEmployeeContractUpdate, transaction: Transaction) => {
    await Employee.update({ ...input }, { where: { id }, transaction })
  },
}
