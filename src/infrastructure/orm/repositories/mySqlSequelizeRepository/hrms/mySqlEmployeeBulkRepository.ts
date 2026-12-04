import { Op, Transaction } from 'sequelize'
import { mySqlEmployeeBulkRepoPort } from '@/application/port/mysql/hrms/mySqlEmployeeBulkRepoPort'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { MCountries } from '@/infrastructure/orm/sqlize/models/MCountries'
import { MState } from '@/infrastructure/orm/sqlize/models/MState'

export const MySqlEmployeeBulkRepository: mySqlEmployeeBulkRepoPort<Transaction> =
  {
    findByCodes: async (codes: string[], transaction: Transaction) => {
      if (!codes.length) return []
      return Employee.findAll({
        where: { code: { [Op.in]: codes } },
        attributes: [
          'id',
          'code',
          'employee_name',
          'origin_country_id',
          'origin_state_id',
          'is_person_with_disability',
          'disability_id',
          'employment_status',
          'confirmation_date',
          'emp_comm_tel_number',
        ],
        transaction,
      })
    },
    listCountries: (transaction: Transaction) =>
      MCountries.findAll({ where: { is_active: 1 }, transaction }),
    listStates: (transaction: Transaction) =>
      MState.findAll({ where: { is_active: 1 }, transaction }),
  }
