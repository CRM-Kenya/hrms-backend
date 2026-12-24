import { Op, Transaction } from 'sequelize'
import { mySqlPerformanceParticipantsDataRepository as performanceParticipantsData } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlPerformanceParticipantsDataRepository'
import { peopleByIds } from './disciplinaryShared'
import { badRequestError } from './employeeCommon'
import { employeeOrganizationId, reachesOrganization } from './performanceOrganization'

/*
 * Who an appraisal cycle is for. It is kept in the cycle's data as "participants":
 *   mode "all"      every active employee
 *   mode "selected" an employee who is in one of the departments, job roles or employee groups, or listed by name
 * "excluded_employee_ids" are taken out of either mode, and "joined_before" leaves out people who joined after it.
 * A cycle without participants is for everyone, like the cycles made before this existed.
 */
export type TParticipants = {
  mode: 'all' | 'selected'
  department_ids: number[]
  designation_ids: number[]
  group_ids: number[]
  employee_ids: number[]
  excluded_employee_ids: number[]
  joined_before: string | null
}

const ids = (v: unknown): number[] => [...new Set((Array.isArray(v) ? v : []).map((x) => Number(x)).filter((x) => Number.isInteger(x) && x > 0))]

export const normaliseParticipants = (raw: unknown): TParticipants => {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const joined = typeof r.joined_before === 'string' && /^\d{4}-\d{2}-\d{2}/.test(r.joined_before) ? r.joined_before.slice(0, 10) : null
  return {
    mode: r.mode === 'selected' ? 'selected' : 'all',
    department_ids: ids(r.department_ids),
    designation_ids: ids(r.designation_ids),
    group_ids: ids(r.group_ids),
    employee_ids: ids(r.employee_ids),
    excluded_employee_ids: ids(r.excluded_employee_ids),
    joined_before: joined,
  }
}

export const isRestricted = (p: TParticipants) => p.mode === 'selected' || p.excluded_employee_ids.length > 0 || Boolean(p.joined_before)

/** a "selected" cycle needs something to select by */
export const validateParticipants = (raw: unknown) => {
  const p = normaliseParticipants(raw)
  if (p.mode === 'selected' && !p.department_ids.length && !p.designation_ids.length && !p.group_ids.length && !p.employee_ids.length)
    throw badRequestError('No participants chosen', 'Pick at least one department, job role, employee group or employee, or make the cycle for all employees.')
  return p
}

const groupMemberIds = async (groupIds: number[], transaction?: Transaction) =>
  groupIds.length
    ? (await performanceParticipantsData.employeeGroupMember.findAll({ where: { group_id: { [Op.in]: groupIds }, is_active: 1 }, attributes: ['employee_id'], transaction })).map((m) => m.employee_id)
    : []

/** the active employees a participants setting covers */
export const matchEmployees = async (raw: unknown, transaction?: Transaction, organizationId?: number | null) => {
  const p = normaliseParticipants(raw)
  const or: Record<string, unknown>[] = []
  if (p.mode === 'selected') {
    const fromGroups = await groupMemberIds(p.group_ids, transaction)
    if (p.department_ids.length) or.push({ emp_department_id: { [Op.in]: p.department_ids } })
    if (p.designation_ids.length) or.push({ emp_designation_id: { [Op.in]: p.designation_ids } })
    const named = [...new Set([...p.employee_ids, ...fromGroups])]
    if (named.length) or.push({ id: { [Op.in]: named } })
    if (!or.length) return [] as { id: number; emp_join_date?: Date }[]
  }
  const and: Record<string, unknown>[] = [{ is_active: 1 }]
  // a cycle of one organization is for the employees of that organization
  if (organizationId) and.push({ emp_doc_sponsor_id: organizationId })
  if (or.length) and.push({ [Op.or]: or })
  if (p.excluded_employee_ids.length) and.push({ id: { [Op.notIn]: p.excluded_employee_ids } })
  if (p.joined_before) and.push({ [Op.or]: [{ emp_join_date: null }, { emp_join_date: { [Op.lte]: p.joined_before } }] })
  return performanceParticipantsData.employee.findAll({ where: { [Op.and]: and } as never, attributes: ['id', 'emp_join_date'], transaction })
}

/** is this employee in the cycle? */
export const isParticipant = async (raw: unknown, employeeId: number, transaction?: Transaction) => {
  const p = normaliseParticipants(raw)
  if (!isRestricted(p)) return true
  if (p.excluded_employee_ids.includes(employeeId)) return false
  const emp = await performanceParticipantsData.employee.findByPk(employeeId, { attributes: ['id', 'emp_department_id', 'emp_designation_id', 'emp_join_date'], transaction })
  if (!emp) return false
  if (p.joined_before && emp.emp_join_date && new Date(emp.emp_join_date).toISOString().slice(0, 10) > p.joined_before) return false
  if (p.mode === 'all') return true
  if (p.employee_ids.includes(employeeId)) return true
  if (emp.emp_department_id && p.department_ids.includes(emp.emp_department_id)) return true
  if (emp.emp_designation_id && p.designation_ids.includes(emp.emp_designation_id)) return true
  return (await groupMemberIds(p.group_ids, transaction)).includes(employeeId)
}

/** preview for the cycle form: how many people, and the first few */
export const participantsPreviewUseCase = async (raw: unknown, transaction: Transaction, organizationId?: number | null) => {
  const p = validateParticipants(raw)
  const rows = await matchEmployees(p, transaction, organizationId)
  const people = await peopleByIds(rows.slice(0, 10).map((r) => r.id), transaction)
  return { count: rows.length, sample: rows.slice(0, 10).map((r) => people.get(r.id)).filter(Boolean) }
}

/** the cycles an employee is part of (cycles that are not set up or are archived are left to the pages) */
export const myCycleIdsUseCase = async (employeeId: number, transaction?: Transaction) => {
  const cycles = await performanceParticipantsData.pfCycle.findAll({ attributes: ['id', 'data', 'organization_id'], transaction })
  const organization = await employeeOrganizationId(employeeId, transaction)
  const out: number[] = []
  for (const c of cycles) if (reachesOrganization(c.organization_id, organization) && (await isParticipant((c.data as Record<string, unknown> | null)?.participants, employeeId, transaction))) out.push(c.id)
  return { cycle_ids: out }
}
