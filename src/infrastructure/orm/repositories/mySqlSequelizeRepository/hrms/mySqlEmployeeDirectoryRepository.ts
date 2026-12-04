import { Transaction } from 'sequelize'
import {
  mySqlEmployeeDirectoryRepoPort,
  TEmployeeDirectoryFind,
} from '@/application/port/mysql/hrms/mySqlEmployeeDirectoryRepoPort'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import { MOffices } from '@/infrastructure/orm/sqlize/models/MOffices'

export const DIRECTORY_ATTRIBUTES = [
  'id',
  'code',
  'employee_name',
  'profile_image',
  'emp_join_date',
  'emp_contract_type',
  'contract_start_date',
  'contract_end_date',
  'emp_comm_tel_number',
  'emp_comm_business_email',
  'is_active',
  'employment_status',
  'confirmation_date',
  'phone_verified_at',
  'emp_department_id',
  'emp_designation_id',
  'office_id',
]

export const MySqlEmployeeDirectoryRepository: mySqlEmployeeDirectoryRepoPort<Transaction> =
  {
    list: async (options: TEmployeeDirectoryFind, transaction: Transaction) => {
      return Employee.findAndCountAll({
        ...options,
        attributes: DIRECTORY_ATTRIBUTES,
        include: [
          {
            model: Department,
            as: 'empDepartment',
            attributes: ['id', 'name'],
          },
          {
            model: Designation,
            as: 'empDesignation',
            attributes: ['id', 'name'],
          },
          { model: MOffices, as: 'office', attributes: ['id', 'name'] },
        ],
        order: [
          ['employee_name', 'ASC'],
          ['id', 'ASC'],
        ],
        distinct: true,
        transaction,
      })
    },
  }
