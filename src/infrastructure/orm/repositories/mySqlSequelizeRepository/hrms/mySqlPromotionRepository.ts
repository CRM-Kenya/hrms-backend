import { Op, Transaction, WhereOptions } from 'sequelize'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { EmployeePromotion } from '@/infrastructure/orm/sqlize/models/EmployeePromotion'
import { EmployeesHistory } from '@/infrastructure/orm/sqlize/models/EmployeesHistory'
import { HrGeneratedLetter } from '@/infrastructure/orm/sqlize/models/HrGeneratedLetter'
import { HrLetterTemplate } from '@/infrastructure/orm/sqlize/models/HrLetterTemplate'
import { Template } from '@/infrastructure/orm/sqlize/models/Template'
import { MySqlRedeploymentRepository } from './mySqlRedeploymentRepository'

export type TPromotionStatus = EmployeePromotion['status']

export type TPromotionCreate = {
  review_type: 'promotion' | 'salary_review'
  employee_id: number
  current_designation_id: number | null
  current_annual_gross: number | null
  new_designation_id: number | null
  new_annual_gross: number | null
  is_gross_edited: number
  effective_date: string
  notify_employee: number
  letter_template_id: number | null
  status: TPromotionStatus
  created_by: number
}

const employeeInclude = {
  model: Employee,
  as: 'employee',
  attributes: ['id', 'code', 'employee_name', 'emp_department_id', 'emp_join_date', 'emp_per_gender'],
  include: [{ model: Department, as: 'empDepartment', attributes: ['id', 'name'] }],
}
const include = [
  employeeInclude,
  { model: Designation, as: 'current_designation', attributes: ['id', 'name'] },
  { model: Designation, as: 'new_designation', attributes: ['id', 'name'] },
  { model: Template, as: 'letter_template', attributes: ['id', 'name'] },
]

const PROMOTION_LETTERS: ('promotion_letter' | 'salary_review_letter')[] = ['promotion_letter', 'salary_review_letter']

/** the letter templates HR made for promotions and salary reviews (a template is a row of templates, with its kind in hr_letter_templates) */
const letterTemplates = async (transaction: Transaction) =>
  (
    await HrLetterTemplate.findAll({
      where: { letter_type: { [Op.in]: PROMOTION_LETTERS }, is_active: 1 },
      include: [{ model: Template, as: 'template', required: true, where: { is_active: 1 }, attributes: ['id', 'name'] }],
      transaction,
    })
  )
    .map((r) => ({ id: r.template_id, name: r.template.name, letter_type: r.letter_type }))
    .sort((a, b) => a.name.localeCompare(b.name))

export const MySqlPromotionRepository = {
  // settings, module lookup, workflow check, employee / pay group lookups are shared with redeployment
  findModuleIdByCode: MySqlRedeploymentRepository.findModuleIdByCode,
  listSettings: MySqlRedeploymentRepository.listSettings,
  upsertSetting: MySqlRedeploymentRepository.upsertSetting,
  isWorkflowActive: MySqlRedeploymentRepository.isWorkflowActive,
  findEmployeesByCodes: MySqlRedeploymentRepository.findEmployeesByCodes,
  findDesignations: MySqlRedeploymentRepository.findDesignations,

  getById: (id: number, transaction: Transaction) => EmployeePromotion.findByPk(id, { include, transaction }),

  /** Employee with the current position shown on the promotion form */
  getEmployee: (id: number, transaction: Transaction) =>
    Employee.findOne({
      where: { id, is_active: 1 },
      attributes: ['id', 'code', 'employee_name', 'emp_designation_id', 'emp_gross_salary', 'emp_department_id', 'emp_basic_salary', 'emp_direct_supervisor_name_id'],
      include: [
        { model: Designation, as: 'empDesignation', attributes: ['id', 'name'] },
        { model: Department, as: 'empDepartment', attributes: ['id', 'name'] },
      ],
      transaction,
    }),

  listDesignations: (transaction: Transaction) => Designation.findAll({ where: { is_active: 1 }, attributes: ['id', 'name'], order: [['name', 'ASC']], transaction }),
  listTemplates: letterTemplates,

  /** the employee a promotion letter is about, with the organization the letter is made for */
  employeeForLetter: (id: number, transaction: Transaction) =>
    Employee.findByPk(id, {
      attributes: ['id', 'code', 'employee_name', 'emp_doc_sponsor_id', 'emp_designation_id', 'emp_department_id', 'emp_comm_business_email', 'emp_comm_personal_email'],
      include: [
        { model: Designation, as: 'empDesignation', attributes: ['id', 'name'] },
        { model: Department, as: 'empDepartment', attributes: ['id', 'name'] },
      ],
      transaction,
    }),

  /** the generated letter of a promotion: its status and who it is for */
  findLetter: (id: number, transaction: Transaction) => HrGeneratedLetter.findByPk(id, { attributes: ['id', 'code', 'status', 'employee_id'], transaction }),
  findTemplates: async (names: string[], transaction: Transaction) =>
    new Map(
      (await letterTemplates(transaction))
        .map((t) => [t.name.replace(/\s+/g, ' ').trim().toLowerCase(), t] as const)
        .filter(([key]) => names.some((n) => n.replace(/\s+/g, ' ').trim().toLowerCase() === key)),
    ),

  /** Promotions that still wait for approval or for their effective date */
  findOpenForEmployees: async (employeeIds: number[], transaction: Transaction) =>
    (
      await EmployeePromotion.findAll({
        where: { employee_id: { [Op.in]: employeeIds }, status: { [Op.in]: ['pending', 'approved'] } },
        attributes: ['employee_id'],
        raw: true,
        transaction,
      })
    ).map((row) => row.employee_id),

  list: async (
    q: { page: number; pageSize: number; search?: string; status?: string; employeeId?: number },
    transaction: Transaction,
  ) => {
    const where: WhereOptions = {}
    if (q.status) Object.assign(where, { status: q.status })
    if (q.employeeId) Object.assign(where, { employee_id: q.employeeId })
    if (q.search) {
      Object.assign(where, { [Op.or]: [{ '$employee.employee_name$': { [Op.like]: `%${q.search}%` } }, { '$employee.code$': { [Op.like]: `%${q.search}%` } }] })
    }
    return EmployeePromotion.findAndCountAll({
      where,
      include,
      order: [['id', 'DESC']],
      limit: q.pageSize,
      offset: (q.page - 1) * q.pageSize,
      distinct: true,
      subQuery: false,
      transaction,
    })
  },

  /** every promotion that is not declined / cancelled, for the overview figures */
  listForOverview: (transaction: Transaction) =>
    EmployeePromotion.findAll({ where: { status: { [Op.in]: ['pending', 'approved', 'effected'] } }, include, order: [['id', 'DESC']], transaction }),

  /** approved promotions whose effective date has come */
  listDue: (today: string, transaction: Transaction) =>
    EmployeePromotion.findAll({ where: { status: 'approved', effective_date: { [Op.lte]: today } }, include, transaction }),

  create: async (input: TPromotionCreate, transaction: Transaction) => {
    const created = await EmployeePromotion.create(input as never, { transaction })
    await created.update({ code: `PRM-${String(created.id).padStart(5, '0')}` }, { transaction })
    return created
  },

  update: (id: number, patch: Partial<EmployeePromotion>, transaction: Transaction) => EmployeePromotion.update(patch, { where: { id }, transaction }),

  /**
   * Applies a promotion to the employee record and writes an employees_history snapshot of the position the employee leaves.
   */
  applyToEmployee: async (promotion: EmployeePromotion, actorId: number, transaction: Transaction) => {
    const employee = await Employee.findByPk(promotion.employee_id, { transaction })
    if (!employee) return
    await EmployeesHistory.create(
      {
        emp_id: employee.id,
        designation_id: employee.emp_designation_id ?? null,
        department_id: employee.emp_department_id,
        supervisor_id: employee.emp_direct_supervisor_name_id ?? null,
        basic_salary: employee.emp_basic_salary ?? null,
        gross_salary: employee.emp_gross_salary ?? null,
        effective_end_date: promotion.effective_date,
        change_type: promotion.review_type === 'promotion' ? 'promotion' : 'salary_revision',
        promotion_id: promotion.id,
        created_by: actorId,
      } as never,
      { transaction },
    )
    const changes: Partial<Employee> = { updated_by: actorId }
    if (promotion.new_designation_id) changes.emp_designation_id = promotion.new_designation_id
    if (promotion.new_annual_gross !== null && promotion.new_annual_gross !== undefined) changes.emp_gross_salary = String(promotion.new_annual_gross)
    await employee.update(changes, { transaction })
  },
}

export type TPromotionRepo = typeof MySqlPromotionRepository
