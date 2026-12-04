import { Op, Transaction } from 'sequelize'
import {
  mySqlEmployeeContractRepoPort,
  TEmployeeContractUpdate,
} from '@/application/port/mysql/hrms/mySqlEmployeeContractRepoPort'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { EmployeeContractRequest } from '@/infrastructure/orm/sqlize/models/EmployeeContractRequest'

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

  findPeriodsByCodes: async (codes: string[], transaction: Transaction) => {
    if (!codes.length) return []
    const employees = await Employee.findAll({
      where: { code: { [Op.in]: codes } },
      attributes: ['id', 'code', 'contract_start_date', 'contract_end_date'],
      transaction,
    })
    return employees.map((e) => ({
      id: e.id,
      code: e.code,
      contract_start_date: e.contract_start_date ?? null,
      contract_end_date: e.contract_end_date ?? null,
    }))
  },

  createExtension: async (input, transaction: Transaction) => {
    await EmployeeContractRequest.create(
      {
        employee_id: input.employeeId,
        request_type: 'extension',
        proposed_end_date: input.proposedEndDate,
        details: input.details,
        status: input.status,
        created_by: input.createdBy,
      },
      { transaction },
    )
    // without an approval workflow the new end date takes effect at once
    if (input.status === 'effected') {
      await Employee.update(
        { contract_end_date: input.proposedEndDate, updated_by: input.createdBy },
        { where: { id: input.employeeId }, transaction },
      )
    }
  },
}
