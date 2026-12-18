import { Op, Transaction } from 'sequelize'
import { CpBulkAction } from '@/infrastructure/orm/sqlize/models/CpBulkAction'
import { CpCompetency } from '@/infrastructure/orm/sqlize/models/CpCompetency'
import { CpRoleCompetency } from '@/infrastructure/orm/sqlize/models/CpRoleCompetency'
import { CpSetting } from '@/infrastructure/orm/sqlize/models/CpSetting'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'

/*
 * Competency: shared rules. The database is in another region, so reads run without a transaction and in
 * parallel; only writes use one.
 */

export type TSettings = { weighted: boolean; manager_share: number; decimals: number }
export type TCsvError = { row: number; column: string; value: string; message: string }

export const RATING_MIN = 1
export const RATING_MAX = 5

export const getSettings = async (transaction?: Transaction): Promise<TSettings> => {
  const row = await CpSetting.findByPk(1, { transaction })
  return { weighted: Boolean(row?.weighted), manager_share: row?.manager_share ?? 100, decimals: row?.decimals ?? 2 }
}

export const logBulk = (action: string, records: number, actorId: number, transaction: Transaction) =>
  CpBulkAction.create({ action, records, created_by: actorId }, { transaction })

export const roundTo = (value: number, decimals: number) => Number(value.toFixed(decimals))

/** One competency's final score: line manager and employee ratings mixed by the configured share */
export const itemFinal = (manager: number | null | undefined, employee: number | null | undefined, settings: TSettings) => {
  if (manager === null || manager === undefined) return null
  if (employee === null || employee === undefined) return roundTo(manager, settings.decimals)
  const share = settings.manager_share / 100
  return roundTo(manager * share + employee * (1 - share), settings.decimals)
}

/** The assessment's final score: plain average, or weighted when weights are switched on */
export const overallScore = (items: { final_score: number | null; weight: number | null }[], settings: TSettings) => {
  const scored = items.filter((i) => i.final_score !== null)
  if (!scored.length) return null
  const weight = (i: { weight: number | null }) => (settings.weighted && i.weight ? Number(i.weight) : 1)
  const total = scored.reduce((sum, i) => sum + Number(i.final_score) * weight(i), 0)
  const divisor = scored.reduce((sum, i) => sum + weight(i), 0)
  return roundTo(total / divisor, settings.decimals)
}

/** Competencies of an employee's department and job role (only active competencies) */
export const roleCompetenciesOf = async (departmentId: number | null | undefined, jobRoleId: number | null | undefined, transaction?: Transaction) => {
  if (!departmentId || !jobRoleId) return []
  const setups = await CpRoleCompetency.findAll({ where: { department_id: departmentId, job_role_id: jobRoleId }, transaction })
  if (!setups.length) return []
  const competencies = await CpCompetency.findAll({ where: { id: { [Op.in]: setups.map((s) => s.competency_id) }, is_active: 1 }, transaction })
  const byId = new Map(competencies.map((c) => [c.id, c]))
  return setups.flatMap((s) => {
    const competency = byId.get(s.competency_id)
    return competency ? [{ setup: s, competency }] : []
  })
}

export const employeeRoleOf = async (employeeId: number, transaction?: Transaction) =>
  Employee.findByPk(employeeId, { attributes: ['id', 'employee_name', 'emp_department_id', 'job_role_id'], transaction })

export const csvResult = (total_rows: number, errors: TCsvError[]) => {
  const failed_count = new Set(errors.map((e) => e.row)).size
  return { total_rows, failed_count, success_count: total_rows - failed_count, errors }
}
