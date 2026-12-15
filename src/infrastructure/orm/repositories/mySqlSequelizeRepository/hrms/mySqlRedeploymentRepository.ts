import { Op, Transaction } from 'sequelize'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { EmployeeRedeploymentRequest } from '@/infrastructure/orm/sqlize/models/EmployeeRedeploymentRequest'
import { EmployeesHistory } from '@/infrastructure/orm/sqlize/models/EmployeesHistory'
import { HrModuleSetting } from '@/infrastructure/orm/sqlize/models/HrModuleSetting'
import { MJobRoles } from '@/infrastructure/orm/sqlize/models/MJobRoles'
import { Module } from '@/infrastructure/orm/sqlize/models/Module'
import { MOffices } from '@/infrastructure/orm/sqlize/models/MOffices'
import { MPaygrade } from '@/infrastructure/orm/sqlize/models/MPaygrade'
import { MRedeploymentReason } from '@/infrastructure/orm/sqlize/models/MRedeploymentReason'
import { Organization } from '@/infrastructure/orm/sqlize/models/Organization'
import { ApprovalWorkflow } from '@/infrastructure/orm/sqlize/models/ApprovalWorkflow'
import { Contract_Type } from '@/infrastructure/configs/constants/enums'

export type TRedeploymentCreate = {
  employee_id: number
  requested_by: number
  scope: 'Intra' | 'Inter'
  department_id: number
  job_role_id: number
  region: string
  proposed_office_id: number
  proposed_organization_id: number | null
  proposed_supervisor_id: number | null
  countersigning_id: number | null
  proposed_designation_id: number | null
  proposed_paygrade_id: number | null
  proposed_gross_salary: number | null
  proposed_start_date: string
  reason_id: number
  contract_type: string | null
  contract_end_date: string | null
  cost_center: string | null
  retain_confirmation: number | null
  approval_required: number
  notify_employee: number
  letter_template: string | null
}

const keyOf = (name: string) => name.replace(/\s+/g, ' ').trim().toLowerCase()
const byName = <T extends { id: number; name: string }>(rows: T[]) => new Map(rows.map((row) => [keyOf(row.name), row]))

export const MySqlRedeploymentRepository = {
  findModuleIdByCode: async (code: string, transaction: Transaction) =>
    (await Module.findOne({ where: { code }, attributes: ['id'], transaction }))?.id ?? null,

  listSettings: (moduleId: number, transaction: Transaction) => HrModuleSetting.findAll({ where: { module_id: moduleId }, transaction }),

  upsertSetting: async (
    moduleId: number,
    input: { setting_key: string; setting_value: string | null; value_type: 'boolean' | 'string'; approval_workflow_id: number | null; description: string },
    userId: number | undefined,
    transaction: Transaction,
  ) => {
    const existing = await HrModuleSetting.findOne({ where: { module_id: moduleId, setting_key: input.setting_key }, transaction })
    if (existing) await existing.update({ ...input, updated_by: userId }, { transaction })
    else await HrModuleSetting.create({ ...input, module_id: moduleId, created_by: userId }, { transaction })
  },

  isWorkflowActive: async (id: number, transaction: Transaction) => (await ApprovalWorkflow.count({ where: { id, is_active: 1 }, transaction })) > 0,

  /** Employees by staff code; codes are 5 characters in HRMS so a short numeric code is also tried zero padded */
  findEmployeesByCodes: async (codes: string[], transaction: Transaction) => {
    const variants = [...new Set(codes.flatMap((code) => [code, /^\d+$/.test(code) ? code.padStart(5, '0') : code]))]
    if (!variants.length) return []
    return Employee.findAll({
      where: { code: { [Op.in]: variants }, is_active: 1 },
      attributes: [
        'id',
        'code',
        'employee_name',
        'emp_department_id',
        'job_role_id',
        'office_id',
        'emp_designation_id',
        'paygrade_id',
        'emp_direct_supervisor_name_id',
        'emp_gross_salary',
        'emp_basic_salary',
      ],
      transaction,
    })
  },

  findDepartments: async (names: string[], transaction: Transaction) =>
    byName(await Department.findAll({ where: { name: { [Op.in]: names } }, attributes: ['id', 'name'], transaction })),
  findJobRoles: async (names: string[], transaction: Transaction) => {
    const rows = await MJobRoles.findAll({ where: { name: { [Op.in]: names } }, attributes: ['id', 'name', 'department_id'], transaction })
    const map = new Map<string, MJobRoles[]>()
    rows.forEach((row) => map.set(keyOf(row.name), [...(map.get(keyOf(row.name)) ?? []), row]))
    return map
  },
  findOffices: async (names: string[], transaction: Transaction) =>
    byName(await MOffices.findAll({ where: { name: { [Op.in]: names } }, attributes: ['id', 'name'], transaction })),
  findOrganizations: async (names: string[], transaction: Transaction) =>
    byName(await Organization.findAll({ where: { name: { [Op.in]: names } }, attributes: ['id', 'name'], transaction })),
  findDesignations: async (names: string[], transaction: Transaction) =>
    byName(await Designation.findAll({ where: { name: { [Op.in]: names } }, attributes: ['id', 'name'], transaction })),
  findPaygrades: async (names: string[], transaction: Transaction) =>
    byName(await MPaygrade.findAll({ where: { name: { [Op.in]: names }, is_active: 1 }, attributes: ['id', 'name'], transaction })),
  findReasons: async (names: string[], transaction: Transaction) =>
    byName(await MRedeploymentReason.findAll({ where: { name: { [Op.in]: names }, is_active: 1 }, attributes: ['id', 'name'], transaction })),

  /** employees that already have a redeployment waiting */
  findEmployeesWithOpenRequest: async (employeeIds: number[], transaction: Transaction) =>
    (
      await EmployeeRedeploymentRequest.findAll({
        where: { employee_id: { [Op.in]: employeeIds }, status: 'pending_processing' },
        attributes: ['employee_id'],
        raw: true,
        transaction,
      })
    ).map((row) => row.employee_id),

  createRequest: async (input: TRedeploymentCreate, status: 'pending_processing' | 'effected', transaction: Transaction) => {
    const request = await EmployeeRedeploymentRequest.create(
      { ...input, status, effected_at: status === 'effected' ? new Date() : null, created_by: input.requested_by } as never,
      { transaction },
    )
    await request.update({ code: `RDP${String(request.id).padStart(6, '0')}` }, { transaction })
    return request
  },

  /**
   * Applies a redeployment to the employee record and writes an employees_history snapshot of the position the
   * employee leaves (change_type = redeployment).
   */
  applyToEmployee: async (employee: Employee, input: TRedeploymentCreate, allowSalary: boolean, transaction: Transaction) => {
    await EmployeesHistory.create(
      {
        emp_id: employee.id,
        designation_id: employee.emp_designation_id ?? input.proposed_designation_id,
        department_id: employee.emp_department_id,
        supervisor_id: employee.emp_direct_supervisor_name_id ?? null,
        basic_salary: employee.emp_basic_salary ?? null,
        gross_salary: employee.emp_gross_salary ?? null,
        paygrade_id: employee.paygrade_id ?? null,
        effective_end_date: input.proposed_start_date,
        change_type: 'redeployment',
        created_by: input.requested_by,
      } as never,
      { transaction },
    )
    const changes: Partial<Employee> = {
      emp_department_id: input.department_id,
      job_role_id: input.job_role_id,
      office_id: input.proposed_office_id,
      updated_by: input.requested_by,
    }
    if (input.proposed_supervisor_id) changes.emp_direct_supervisor_name_id = input.proposed_supervisor_id
    if (input.proposed_designation_id) changes.emp_designation_id = input.proposed_designation_id
    if (input.proposed_paygrade_id) changes.paygrade_id = input.proposed_paygrade_id
    if (allowSalary && input.proposed_gross_salary !== null) changes.emp_gross_salary = String(input.proposed_gross_salary)
    if (input.contract_type) changes.emp_contract_type = input.contract_type as Contract_Type
    if (input.contract_end_date) changes.contract_end_date = input.contract_end_date
    await employee.update(changes, { transaction })
  },
}

export type TRedeploymentRepo = typeof MySqlRedeploymentRepository
