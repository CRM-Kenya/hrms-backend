import { Op, Transaction } from 'sequelize'
import { CpCategory } from '@/infrastructure/orm/sqlize/models/CpCategory'
import { CpCompetency } from '@/infrastructure/orm/sqlize/models/CpCompetency'
import { CpRoleCompetency } from '@/infrastructure/orm/sqlize/models/CpRoleCompetency'
import { CpRoleUpload } from '@/infrastructure/orm/sqlize/models/CpRoleUpload'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { MJobRoles } from '@/infrastructure/orm/sqlize/models/MJobRoles'
import { peopleByIds } from './disciplinaryShared'
import { badRequestError, notFoundError } from './employeeCommon'
import { csvResult, logBulk, TCsvError } from './competencyShared'

/* Competency > Job Role Setup: the competencies (and level) each department and job role needs */

const SEVERITIES = ['low', 'medium', 'high'] as const

const ensureRole = async (departmentId: number, jobRoleId: number) => {
  const [department, jobRole] = await Promise.all([Department.findByPk(departmentId, { attributes: ['id', 'name'] }), MJobRoles.findByPk(jobRoleId, { attributes: ['id', 'name', 'department_id'] })])
  if (!department) throw notFoundError('Department', departmentId)
  if (!jobRole) throw notFoundError('Job role', jobRoleId)
  if (jobRole.department_id && jobRole.department_id !== departmentId) throw badRequestError('This job role belongs to another department')
  return { department, jobRole }
}

/** Competencies set up for one role, with the level expected */
export const roleCompetencyListUseCase = async (departmentId: number, jobRoleId: number) => {
  const setups = await CpRoleCompetency.findAll({ where: { department_id: departmentId, job_role_id: jobRoleId } })
  const competencies = setups.length ? await CpCompetency.findAll({ where: { id: { [Op.in]: setups.map((s) => s.competency_id) } } }) : []
  const categories = competencies.length ? await CpCategory.findAll({ where: { id: { [Op.in]: competencies.map((c) => c.category_id) } } }) : []
  const category = new Map(categories.map((c) => [c.id, c.title]))
  const byId = new Map(competencies.map((c) => [c.id, c]))
  return setups
    .flatMap((s) => {
      const c = byId.get(s.competency_id)
      return c
        ? [{ competency_id: c.id, name: c.name, category: category.get(c.category_id) ?? null, is_active: c.is_active, proficiency_level: s.proficiency_level, severity: s.severity, days_to_acquire: s.days_to_acquire }]
        : []
    })
    .sort((a, b) => a.name.localeCompare(b.name))
}

type TRoleRow = { competency?: string; level?: string | number; severity?: string; days?: string | number }

/** Checks a role file (rows already read from the CSV); a real upload adds or updates the valid rows */
export const roleBulkUploadUseCase = async (
  input: { department_id: number; job_role_id: number; file_name: string; rows: TRoleRow[]; dry_run: boolean },
  actorId: number,
  transaction: Transaction,
) => {
  await ensureRole(input.department_id, input.job_role_id)
  const active = await CpCompetency.findAll({ where: { is_active: 1 }, transaction })
  const byName = new Map(active.map((c) => [c.name.toLowerCase(), c]))
  const errors: TCsvError[] = []
  const valid = new Map<number, { competency_id: number; proficiency_level: number; severity: (typeof SEVERITIES)[number]; days_to_acquire: number }>()
  input.rows.forEach((raw, index) => {
    const row = index + 2
    const name = String(raw.competency ?? '').trim()
    const level = String(raw.level ?? '').trim()
    const severity = String(raw.severity ?? '').trim().toLowerCase()
    const days = String(raw.days ?? '').trim()
    const competency = byName.get(name.toLowerCase())
    const before = errors.length
    if (!competency) errors.push({ row, column: 'Competency', value: name, message: 'Not an active competency in the library' })
    else if (valid.has(competency.id)) errors.push({ row, column: 'Competency', value: name, message: 'This competency is listed twice' })
    if (!/^[1-5]$/.test(level)) errors.push({ row, column: 'Proficiency Level', value: level, message: 'Enter a level from 1 to 5' })
    if (!SEVERITIES.includes(severity as (typeof SEVERITIES)[number])) errors.push({ row, column: 'Severity', value: severity, message: 'Use Low, Medium or High' })
    if (!/^\d{1,4}$/.test(days)) errors.push({ row, column: 'Time To Acquire', value: days, message: 'Enter a number of days' })
    if (competency && errors.length === before) {
      valid.set(competency.id, { competency_id: competency.id, proficiency_level: Number(level), severity: severity as (typeof SEVERITIES)[number], days_to_acquire: Number(days) })
    }
  })
  if (!input.dry_run && valid.size) {
    await CpRoleCompetency.bulkCreate(
      [...valid.values()].map((v) => ({ ...v, department_id: input.department_id, job_role_id: input.job_role_id, created_by: actorId, updated_by: actorId })),
      { transaction, updateOnDuplicate: ['proficiency_level', 'severity', 'days_to_acquire', 'updated_by'] },
    )
    await CpRoleUpload.create({ department_id: input.department_id, job_role_id: input.job_role_id, file_name: input.file_name.slice(0, 250), row_count: valid.size, created_by: actorId }, { transaction })
    await logBulk('Uploaded job role competencies', valid.size, actorId, transaction)
  }
  return csvResult(input.rows.length, errors)
}

export const roleUploadListUseCase = async (paging: { page: number; pageSize: number }) => {
  const { rows, count } = await CpRoleUpload.findAndCountAll({ order: [['id', 'DESC']], limit: paging.pageSize, offset: (paging.page - 1) * paging.pageSize })
  const departmentIds = [...new Set(rows.map((r) => r.department_id))]
  const roleIds = [...new Set(rows.map((r) => r.job_role_id))]
  const [people, departments, roles] = await Promise.all([
    peopleByIds(rows.map((r) => r.created_by)),
    departmentIds.length ? Department.findAll({ where: { id: { [Op.in]: departmentIds } }, attributes: ['id', 'name'] }) : [],
    roleIds.length ? MJobRoles.findAll({ where: { id: { [Op.in]: roleIds } }, attributes: ['id', 'name'] }) : [],
  ])
  const department = new Map(departments.map((d) => [d.id, d.name]))
  const role = new Map(roles.map((r) => [r.id, r.name]))
  return {
    count,
    rows: rows.map((r) => ({
      id: r.id,
      file_name: r.file_name,
      department: department.get(r.department_id) ?? null,
      job_role: role.get(r.job_role_id) ?? null,
      rows: r.row_count,
      uploaded_by: people.get(r.created_by)?.employee_name ?? null,
      uploaded_at: r.created_at,
    })),
  }
}
