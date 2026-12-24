import { Transaction } from 'sequelize'
import { mySqlPerformanceSharedObjectivesDataRepository as performanceSharedObjectivesData } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlPerformanceSharedObjectivesDataRepository'
import type { PfObjective } from '@/infrastructure/orm/sqlize/models/PfObjective'
import { badRequestError, conflictError, notFoundError } from './employeeCommon'
import { forbiddenError } from './leaveCommon'
import { ensureBeforeDeadline, ensureWeightFits, loadOpenCycle, loadRules, on } from './performanceRules'
import { ensureSelfCreate } from './performanceUseCase'
import { employeeOrganizationId, reachesOrganization } from './performanceOrganization'

/*
 * Company and Department objectives. HR sets them up like the other objectives (scope "company" with owner
 * "company", or scope "department" with the department id as owner). Employees see the ones of the company and
 * of their own department (Self Service switches "see Company/Departmental Objectives") and can copy one into their
 * own objectives for a cycle when the duplication switch allows it. HR can copy them on to another department or employee.
 */
type TBody = Record<string, unknown>
const text = (v: unknown) => (typeof v === 'string' ? v : v === null || v === undefined ? '' : String(v))

const view = (row: PfObjective, departmentName?: string | null) => ({
  ...((row.data ?? {}) as TBody),
  id: String(row.id),
  status: row.status ?? 'active',
  department_name: departmentName ?? null,
})

const sharedRows = async (scope: 'company' | 'department', transaction?: Transaction) =>
  (await performanceSharedObjectivesData.pfObjective.findAll({ where: { status: 'active' }, order: [['id', 'ASC']], limit: 5000, transaction })).filter((r) => text(r.data?.scope) === scope)

/** the company's and the signed-in employee's department's objectives, and what the employee may do with them */
export const mySharedObjectivesUseCase = async (employeeId: number) => {
  const [rules, employee] = await Promise.all([loadRules(), performanceSharedObjectivesData.employee.findByPk(employeeId, { attributes: ['id', 'emp_department_id'] })])
  const departmentId = employee?.emp_department_id ?? null
  const organization = await employeeOrganizationId(employeeId)
  const department = departmentId ? await performanceSharedObjectivesData.department.findByPk(departmentId, { attributes: ['id', 'name'] }) : null
  const [company, dept] = await Promise.all([on(rules, 'ss_company') ? sharedRows('company') : [], on(rules, 'ss_department') && departmentId ? sharedRows('department') : []])
  return {
    company: company.filter((r) => reachesOrganization(r.organization_id, organization)).map((r) => view(r)),
    department: dept.filter((r) => text(r.data?.owner) === String(departmentId) && reachesOrganization(r.organization_id, organization)).map((r) => view(r, department?.name)),
    department_name: department?.name ?? null,
    can_copy_company: on(rules, 'du_emp_comp'),
    can_copy_department: on(rules, 'du_emp_dept'),
  }
}

const KEEP = ['perspective', 'title', 'description', 'weight', 'frequency', 'desired_result', 'target', 'kpi_type', 'threshold', 'data_source']

/** an employee copies a company or department objective into their own objectives (a draft) for a cycle */
export const mySharedObjectiveCopyUseCase = async (sourceId: number, cycleId: number, employeeId: number, transaction: Transaction) => {
  const source = await performanceSharedObjectivesData.pfObjective.findByPk(sourceId, { transaction })
  const scope = text(source?.data?.scope)
  if (!source || source.status !== 'active' || (scope !== 'company' && scope !== 'department')) throw notFoundError('Objective', sourceId)
  const rules = await loadRules(transaction)
  if (!on(rules, scope === 'company' ? 'ss_company' : 'ss_department')) throw forbiddenError('Not available', `Employees can't see ${scope} objectives.`)
  if (!on(rules, scope === 'company' ? 'du_emp_comp' : 'du_emp_dept'))
    throw forbiddenError('Copying is switched off', `Employees can't copy ${scope} objectives into their own objectives. Ask the People & Culture team.`)
  if (scope === 'department') {
    const employee = await performanceSharedObjectivesData.employee.findByPk(employeeId, { attributes: ['id', 'emp_department_id'], transaction })
    if (!employee?.emp_department_id || text(source.data?.owner) !== String(employee.emp_department_id)) throw notFoundError('Objective', sourceId)
  }
  if (!reachesOrganization(source.organization_id, await employeeOrganizationId(employeeId, transaction))) throw notFoundError('Objective', sourceId)
  ensureSelfCreate(rules)
  const { data: cycle } = await loadOpenCycle(cycleId, transaction, employeeId)
  ensureBeforeDeadline(cycle)
  const mine = await performanceSharedObjectivesData.pfMyObjective.findAll({ where: { cycle_id: cycleId, employee_id: employeeId }, attributes: ['data'], transaction })
  if (mine.some((o) => Number(o.data?.source_objective_id) === sourceId)) throw conflictError('Already copied', 'You have already copied this objective into this appraisal cycle.')
  const weight = Number(source.data?.weight ?? 0)
  await ensureWeightFits(cycle, rules, employeeId, cycleId, weight, null, transaction)
  const d = (source.data ?? {}) as TBody
  const data: TBody = { measure: text(d.measures ?? d.measure) }
  for (const k of KEEP) if (d[k] !== undefined) data[k] = d[k]
  data.parent_objective = text(d.title)
  data.source_objective_id = sourceId
  data.source_scope = scope
  const row = await performanceSharedObjectivesData.pfMyObjective.create({ cycle_id: cycleId, employee_id: employeeId, status: 'draft', data, created_by: employeeId } as never, { transaction })
  return { id: String(row.id), title: text(d.title) }
}

/** HR copies a company or department objective to another department or to an employee */
export const objectiveDuplicateUseCase = async (id: number, toScope: 'employee' | 'department', toOwner: string, actorId: number, transaction: Transaction) => {
  const source = await performanceSharedObjectivesData.pfObjective.findByPk(id, { transaction })
  const from = text(source?.data?.scope)
  if (!source) throw notFoundError('Objective', id)
  if (from !== 'company' && from !== 'department') throw badRequestError('Only company and department objectives can be copied here')
  const key = `du_admin_${from === 'company' ? 'comp' : 'dept'}_${toScope === 'employee' ? 'emp' : 'dept'}`
  const rules = await loadRules(transaction)
  if (!on(rules, key)) throw forbiddenError('Copying is switched off', `Admins can't copy ${from} objectives to ${toScope === 'employee' ? 'an employee' : 'another department'}. Change this in Performance settings.`)
  let label = ''
  let employeeId: number | null = null
  if (toScope === 'employee') {
    const employee = await performanceSharedObjectivesData.employee.findByPk(Number(toOwner), { attributes: ['id', 'code', 'employee_name'], transaction })
    if (!employee) throw notFoundError('Employee', Number(toOwner))
    employeeId = employee.id
    label = employee.code ? `${employee.employee_name} (${employee.code})` : employee.employee_name
  } else {
    const department = await performanceSharedObjectivesData.department.findByPk(Number(toOwner), { attributes: ['id', 'name'], transaction })
    if (!department) throw notFoundError('Department', Number(toOwner))
    if (from === 'department' && String(department.id) === text(source.data?.owner)) throw badRequestError('Choose another department', 'This objective already belongs to that department.')
    label = department.name
  }
  const d = (source.data ?? {}) as TBody
  const row = await performanceSharedObjectivesData.pfObjective.create(
    { cycle_id: source.cycle_id, employee_id: employeeId, organization_id: toScope === 'employee' ? null : source.organization_id, status: 'active', data: { ...d, scope: toScope, owner: String(toOwner), owner_label: label, copied_from: id }, created_by: actorId } as never,
    { transaction }
  )
  return { id: String(row.id), scope: toScope, owner: String(toOwner), owner_label: label }
}
