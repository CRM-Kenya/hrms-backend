import { Includeable, Op, Transaction, WhereOptions } from 'sequelize'
import { Model } from 'sequelize-typescript'
import {
  mySqlEmployeeAddressRepoPort,
  mySqlEmployeeCertificationRepoPort,
  mySqlEmployeeEducationRepoPort,
  mySqlEmployeeExperienceRepoPort,
  mySqlEmployeeFamilyRepoPort,
  mySqlEmployeeRecordRepoPort,
} from '@/application/port/mysql/hrms/mySqlEmployeeRecordRepoPort'
import { EmployeeAddress } from '@/infrastructure/orm/sqlize/models/EmployeeAddress'
import { EmployeeEducation } from '@/infrastructure/orm/sqlize/models/EmployeeEducation'
import { EmployeeExperience } from '@/infrastructure/orm/sqlize/models/EmployeeExperience'
import { EmployeeCertification } from '@/infrastructure/orm/sqlize/models/EmployeeCertification'
import { Employee_Dependent_Details } from '@/infrastructure/orm/sqlize/models/Employee_Dependent_Details'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type RecordModel = typeof Model & { new (): any }

/**
 * Builds the repository of an employee tab table. Every query is scoped to the employee and to active rows.
 * `manualUpdatedAt` is set for tables whose model has timestamps switched off.
 */
const buildEmployeeRecordRepository = <M>(
  model: RecordModel,
  order: [string, 'ASC' | 'DESC'][],
  manualUpdatedAt = false,
): mySqlEmployeeRecordRepoPort<Transaction, M> => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const m = model as any
  const stamp = () => (manualUpdatedAt ? { updated_at: new Date() } : {})
  return {
    listByEmployee: async (employeeId: number, where: WhereOptions, transaction: Transaction, include?: Includeable[]) => {
      return m.findAll({
        where: { ...where, employee_id: employeeId, is_active: 1 },
        include,
        order,
        transaction,
      })
    },

    getSingle: async (employeeId: number, id: number, transaction: Transaction, include?: Includeable[]) => {
      return m.findOne({ where: { id, employee_id: employeeId, is_active: 1 }, include, transaction })
    },

    create: async (data: Record<string, unknown>, transaction: Transaction) => {
      return m.create(data, { transaction })
    },

    edit: async (employeeId: number, id: number, data: Record<string, unknown>, transaction: Transaction) => {
      await m.update({ ...data, ...stamp() }, { where: { id, employee_id: employeeId }, transaction })
    },

    softDelete: async (employeeId: number, id: number, updatedBy: number | undefined, transaction: Transaction) => {
      await m.update(
        { is_active: 0, updated_by: updatedBy ?? null, ...stamp() },
        { where: { id, employee_id: employeeId }, transaction },
      )
    },
  }
}

export const MySqlEmployeeAddressRepository: mySqlEmployeeAddressRepoPort<Transaction> = {
  ...buildEmployeeRecordRepository<EmployeeAddress>(EmployeeAddress, [
    ['is_primary', 'DESC'],
    ['id', 'ASC'],
  ]),
  clearPrimary: async (employeeId: number, exceptId: number, transaction: Transaction) => {
    await EmployeeAddress.update(
      { is_primary: 0 },
      { where: { employee_id: employeeId, id: { [Op.ne]: exceptId }, is_primary: 1 }, transaction },
    )
  },
}

export const MySqlEmployeeFamilyRepository: mySqlEmployeeFamilyRepoPort<Transaction> =
  buildEmployeeRecordRepository<Employee_Dependent_Details>(
    Employee_Dependent_Details,
    [
      ['detail_type', 'ASC'],
      ['id', 'ASC'],
    ],
    true,
  )

export const MySqlEmployeeEducationRepository: mySqlEmployeeEducationRepoPort<Transaction> =
  buildEmployeeRecordRepository<EmployeeEducation>(EmployeeEducation, [
    ['start_date', 'DESC'],
    ['id', 'DESC'],
  ])

export const MySqlEmployeeExperienceRepository: mySqlEmployeeExperienceRepoPort<Transaction> =
  buildEmployeeRecordRepository<EmployeeExperience>(EmployeeExperience, [
    ['is_current', 'DESC'],
    ['start_date', 'DESC'],
  ])

export const MySqlEmployeeCertificationRepository: mySqlEmployeeCertificationRepoPort<Transaction> =
  buildEmployeeRecordRepository<EmployeeCertification>(EmployeeCertification, [
    ['start_date', 'DESC'],
    ['id', 'DESC'],
  ])
