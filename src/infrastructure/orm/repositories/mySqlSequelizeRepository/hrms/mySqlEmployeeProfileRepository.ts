import { Includeable, Transaction } from 'sequelize'
import { mySqlEmployeeProfileRepoPort } from '@/application/port/mysql/hrms/mySqlEmployeeProfileRepoPort'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { MState } from '@/infrastructure/orm/sqlize/models/MState'
import { EmployeeBankDetails } from '@/infrastructure/orm/sqlize/models/EmployeeBankDetails'

export const MySqlEmployeeProfileRepository: mySqlEmployeeProfileRepoPort<Transaction> = {
  getEmployee: async (id: number, transaction: Transaction, include?: Includeable[]) => {
    return Employee.findByPk(id, {
      attributes: { exclude: ['emp_basic_salary', 'emp_gross_salary'] },
      include,
      transaction,
    })
  },

  updateEmployee: async (id: number, data: Record<string, unknown>, transaction: Transaction) => {
    await Employee.update(data, { where: { id }, transaction })
  },


  getState: async (id: number, transaction: Transaction) => {
    return MState.findByPk(id, { transaction })
  },

  getBankDetails: async (employeeId: number, transaction: Transaction) => {
    return EmployeeBankDetails.findAll({ where: { employee_id: employeeId }, transaction })
  },
}
