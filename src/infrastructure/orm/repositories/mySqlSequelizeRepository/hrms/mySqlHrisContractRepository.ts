import { Op, Transaction, WhereOptions } from 'sequelize'
import dayjs from 'dayjs'
import { mySqlHrisContractRepoPort, TContractListRow } from '@/application/port/mysql/hrms/mySqlHrisContractRepoPort'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import { MOffices } from '@/infrastructure/orm/sqlize/models/MOffices'
import { EmployeeContract } from '@/infrastructure/orm/sqlize/models/EmployeeContract'
import { HrContractType } from '@/infrastructure/orm/sqlize/models/HrContractType'

const day = (value: unknown) => (value ? (value instanceof Date ? value.toISOString() : String(value)).slice(0, 10) : null)
const typeLabel = (value?: string | null) => (value ? value.charAt(0).toUpperCase() + value.slice(1) : null)

const LIST_ATTRS = ['id', 'code', 'employee_name', 'emp_join_date', 'emp_contract_type', 'contract_start_date', 'contract_end_date', 'is_active']
const listInclude = [
  { model: Department, as: 'empDepartment', attributes: ['id', 'name'] },
  { model: Designation, as: 'empDesignation', attributes: ['id', 'name'] },
  { model: MOffices, as: 'office', attributes: ['id', 'name'] },
]

export const MySqlHrisContractRepository: mySqlHrisContractRepoPort<Transaction> = {
  listEmployees: async ({ search, department_id, contract_type, scope, expiringDays, page, pageSize }, transaction) => {
    const and: WhereOptions[] = []
    if (scope === 'active' || scope === 'expiring') and.push({ is_active: 1 })
    if (scope === 'inactive') and.push({ is_active: 0 })
    if (scope === 'expiring') {
      and.push({ contract_end_date: { [Op.between]: [dayjs().format('YYYY-MM-DD'), dayjs().add(expiringDays, 'day').format('YYYY-MM-DD')] } })
    }
    if (department_id) and.push({ emp_department_id: department_id })
    if (contract_type) {
      // the employees table only knows permanent / temporary: a type with an end date is temporary
      const type = await HrContractType.findOne({ where: { title: contract_type }, transaction })
      and.push({ emp_contract_type: type ? (Number(type.has_end_date) === 1 ? 'temporary' : 'permanent') : contract_type.toLowerCase() })
    }
    if (search) {
      const like = `%${search}%`
      and.push({ [Op.or]: [{ employee_name: { [Op.like]: like } }, { code: { [Op.like]: like } }] })
    }
    const { rows, count } = await Employee.findAndCountAll({
      where: { [Op.and]: and },
      attributes: LIST_ATTRS,
      include: listInclude,
      order: [['employee_name', 'ASC'], ['id', 'ASC']],
      limit: pageSize,
      offset: (page - 1) * pageSize,
      distinct: true,
      transaction,
    })
    const mapped: TContractListRow[] = rows.map((e) => ({
      id: e.id,
      code: e.code,
      employee_name: e.employee_name,
      department: e.empDepartment?.name ?? null,
      designation: e.empDesignation?.name ?? null,
      office: e.office?.name ?? null,
      contract_type: typeLabel(e.emp_contract_type),
      contract_start_date: day(e.contract_start_date),
      contract_end_date: day(e.contract_end_date),
      employment_start_date: day(e.emp_join_date),
      is_active: Number(e.is_active) === 1 ? 1 : 0,
    }))
    return { rows: mapped, count }
  },

  getBasics: async (employeeId, transaction) => {
    const e = await Employee.findByPk(employeeId, {
      attributes: [
        'id', 'code', 'employee_name', 'emp_comm_business_email', 'emp_per_gender', 'emp_per_dob', 'is_active', 'emp_join_date',
        'emp_contract_type', 'contract_start_date', 'contract_end_date', 'emp_direct_supervisor_name_id', 'emp_gross_salary',
        'emp_department_id', 'emp_designation_id',
      ],
      include: [
        { model: Department, as: 'empDepartment', attributes: ['id', 'name', 'hod_employee_id'] },
        { model: Designation, as: 'empDesignation', attributes: ['id', 'name'] },
        { model: MOffices, as: 'office', attributes: ['id', 'name'] },
      ],
      transaction,
    })
    if (!e) return null
    return {
      id: e.id,
      code: e.code,
      employee_name: e.employee_name,
      email: e.emp_comm_business_email ?? null,
      gender: e.emp_per_gender ?? null,
      date_of_birth: day(e.emp_per_dob),
      is_active: Number(e.is_active) === 1 ? 1 : 0,
      department_id: e.emp_department_id ?? null,
      department: e.empDepartment?.name ?? null,
      designation_id: e.emp_designation_id ?? null,
      designation: e.empDesignation?.name ?? null,
      office: e.office?.name ?? null,
      employment_start_date: day(e.emp_join_date),
      emp_contract_type: e.emp_contract_type ?? null,
      contract_start_date: day(e.contract_start_date),
      contract_end_date: day(e.contract_end_date),
      line_manager_id: e.emp_direct_supervisor_name_id ?? null,
      hod_id: e.empDepartment?.hod_employee_id ?? null,
      monthly_gross_salary: e.emp_gross_salary ? Number(e.emp_gross_salary) : null,
    }
  },

  getPartnerId: async (employeeId, transaction) =>
    (await Employee.findOne({ where: { id: employeeId }, attributes: ['partner_employee_id'], transaction }))?.partner_employee_id ?? null,

  history: (employeeId, transaction) =>
    EmployeeContract.findAll({ where: { employee_id: employeeId }, order: [['contract_start_date', 'DESC'], ['id', 'DESC']], transaction }),

  getContract: (id, transaction) => EmployeeContract.findByPk(id, { transaction }),

  findContractType: async (title, transaction) => {
    const row = await HrContractType.findOne({ where: { title }, transaction })
    return row ? { id: row.id, title: row.title, has_end_date: Number(row.has_end_date) === 1, is_active: Number(row.is_active) === 1 } : null
  },

  createContract: async (input, userId, transaction) => {
    // the new contract becomes the current one
    await EmployeeContract.update({ is_current: 0, updated_by: userId }, { where: { employee_id: input.employee_id, is_current: 1 }, transaction })
    const row = await EmployeeContract.create({ ...input, is_current: 1, is_active: 1, created_by: userId } as never, { transaction })
    return row.id
  },

  updateContract: async (id, input, userId, transaction) => {
    await EmployeeContract.update({ ...input, updated_by: userId }, { where: { id }, transaction })
  },

  deleteContract: async (id, transaction) => {
    await EmployeeContract.destroy({ where: { id }, transaction })
  },

  syncEmployee: async (employeeId, input, userId, transaction) => {
    await Employee.update({ ...input, updated_by: userId } as never, { where: { id: employeeId }, transaction })
  },

  designationExists: async (id, transaction) => Boolean(await Designation.count({ where: { id }, transaction })),

  activeEmployeeExists: async (id, transaction) => Boolean(await Employee.count({ where: { id, is_active: 1 }, transaction })),

  setSupervisors: async (employeeId, input, userId, transaction) => {
    if (input.line_manager_id !== undefined) {
      await Employee.update({ emp_direct_supervisor_name_id: input.line_manager_id, updated_by: userId } as never, { where: { id: employeeId }, transaction })
    }
    if (input.partner_id !== undefined) {
      await Employee.update({ partner_employee_id: input.partner_id, updated_by: userId } as never, { where: { id: employeeId }, transaction })
    }
  },

  setEmploymentStart: async (employeeId, date, userId, transaction) => {
    await Employee.update({ emp_join_date: date, updated_by: userId } as never, { where: { id: employeeId }, transaction })
  },
}
