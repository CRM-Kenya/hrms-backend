import { Op, Transaction } from 'sequelize'
import { mySqlPerformanceRulesDataRepository as performanceRulesData } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlPerformanceRulesDataRepository'
import { forbiddenError } from './leaveCommon'
import { notFoundError } from './employeeCommon'
import { isParticipant } from './performanceParticipants'
import { employeeOrganizationId, reachesOrganization } from './performanceOrganization'

/*
 * Performance settings that the API enforces. The screens save every switch under the "settings" key;
 * a switch that was never saved has the default the Settings page shows.
 */

export const SETTING_DEFAULTS: Record<string, unknown> = {
  ot_individual: true, ot_jobrole: true, ot_paygroup: true,
  pa_individual: true, pa_paygroup: true, pa_jobrole: true,
  pe_individual: true,
  ac_admin: true, ac_hod: true, ac_lm: true,
  ss_create: true, ss_edit: false, ss_update_scores: false, ss_company: true, ss_department: true,
  kpi_weight_exceed: false, okr_weight_exceed: false,
  go_allow_comments: true, go_emp_comment_kr: true, go_lm_comment_kr: true, go_emp_comment_obj: false, go_lm_comment_obj: false,
  ga_score_all_obj: true, ga_lm_reject: false,
  decimal_point: 0,
  wf_default: 'wf-2', wf_countersign: false,
}

export type TRules = Record<string, unknown>

export const loadRules = async (transaction?: Transaction): Promise<TRules> => {
  const row = await performanceRulesData.pfSetting.findOne({ where: { skey: 'settings' }, transaction })
  return { ...SETTING_DEFAULTS, ...((row?.svalue as TRules | undefined) ?? {}) }
}
export const on = (rules: TRules, key: string) => Boolean(rules[key])

export const today = () => new Date().toISOString().slice(0, 10)

/** objectives can be written in a cycle that is set up, not archived and not over */
export const loadOpenCycle = async (cycleId: number, transaction?: Transaction, employeeId?: number) => {
  const cycle = await performanceRulesData.pfCycle.findByPk(cycleId, { transaction })
  if (!cycle) throw notFoundError('Appraisal cycle', cycleId)
  const d = (cycle.data ?? {}) as Record<string, unknown>
  if (!d.is_setup_complete || d.is_archived || (d.end_date && String(d.end_date) < today()))
    throw forbiddenError('Appraisal cycle is closed', 'This appraisal cycle is not open for objectives (it is a draft, archived or already over).')
  if (employeeId && !(await isParticipant(d.participants, employeeId, transaction)))
    throw forbiddenError('Not in this cycle', 'You are not one of the participants of this appraisal cycle.')
  if (employeeId && !reachesOrganization(cycle.organization_id, await employeeOrganizationId(employeeId, transaction)))
    throw forbiddenError('Not in this cycle', 'This appraisal cycle belongs to another organization.')
  return { cycle, data: d }
}

/** the cycle's objective deadline (a date HR sets in the cycle) must not have passed */
export const ensureBeforeDeadline = (data: Record<string, unknown>) => {
  if (data.objective_deadline_enabled && data.objective_deadline && today() > String(data.objective_deadline))
    throw forbiddenError('Objective deadline passed', `Objectives for this cycle had to be created by ${data.objective_deadline}.`)
}

/** Balanced score card cycles use the KPI switch, OKR-only cycles the OKR switch */
export const ensureWeightFits = async (cycleData: Record<string, unknown>, rules: TRules, employeeId: number, cycleId: number, addWeight: number, ignoreId: number | null, transaction: Transaction) => {
  const okrOnly = Boolean(cycleData.use_okr) && !cycleData.use_balanced_scorecard
  if (on(rules, okrOnly ? 'okr_weight_exceed' : 'kpi_weight_exceed')) return
  const rows = await performanceRulesData.pfMyObjective.findAll({ where: { employee_id: employeeId, cycle_id: cycleId, ...(ignoreId ? { id: { [Op.ne]: ignoreId } } : {}) }, attributes: ['data'], transaction })
  const total = rows.reduce((s, r) => s + Number(r.data?.weight ?? 0), 0) + addWeight
  if (total > 100) throw forbiddenError('Weights above 100%', `The weights of your objectives in this cycle would add up to ${total}%. They can't go above 100%.`)
}
