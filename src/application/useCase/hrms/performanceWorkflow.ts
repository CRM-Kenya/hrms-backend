import { Transaction } from 'sequelize'
import { PfAppraisal } from '@/infrastructure/orm/sqlize/models/PfAppraisal'
import { PfCycle } from '@/infrastructure/orm/sqlize/models/PfCycle'
import { mySqlPerformanceWorkflowDataRepository as performanceWorkflowData } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlPerformanceWorkflowDataRepository'
import { isHrAdmin } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/hrAdminAccess'
import { on, TRules } from './performanceRules'

/*
 * The appraisal workflow (Performance Settings > Workflows). After the line manager completes the ratings the
 * appraisal goes through the other roles of the default workflow, in order:
 *   Reviewer                   the person the appraisal was handed over to (skipped when nobody was)
 *   Countersigning Supervisor  the line manager's own direct supervisor (skipped when there is none)
 *   ARC                        members of the cycle's appraisal review committee; the chairperson's approval passes the stage
 *   Admin                      any HRMS admin
 * Roles without anybody to do them are skipped. A role's actions decide what it must give: Attestation = a
 * comment, Recommendation = a recommendation from the list in Settings.
 */

export type TStage = { role: string; actions: string[] }
type TWorkflowSetting = { id: string; roles: { role: string; actions?: string[] }[] }

export const SUPPORTED_STAGES = ['Reviewer', 'Countersigning Supervisor', 'ARC', 'Admin']
const DEFAULT_WORKFLOWS: TWorkflowSetting[] = [{ id: 'wf-2', roles: [{ role: 'Employee' }, { role: 'Line Manager', actions: ['Total Appraisal', 'Attestation'] }, { role: 'Reviewer', actions: ['Total Appraisal', 'Attestation'] }] }]

export const workflowStages = async (rules: TRules, transaction?: Transaction): Promise<TStage[]> => {
  const row = await performanceWorkflowData.pfSetting.findOne({ where: { skey: 'workflows' }, transaction })
  const list = (Array.isArray(row?.svalue) && (row?.svalue as TWorkflowSetting[]).length ? (row?.svalue as TWorkflowSetting[]) : DEFAULT_WORKFLOWS)
  const wf = list.find((w) => w.id === rules.wf_default) ?? list[0]
  const stages = (wf?.roles ?? []).filter((r) => SUPPORTED_STAGES.includes(r.role)).map((r) => ({ role: r.role, actions: r.actions ?? [] }))
  if (on(rules, 'wf_countersign') && !stages.some((s) => s.role === 'Countersigning Supervisor')) stages.unshift({ role: 'Countersigning Supervisor', actions: ['Total Appraisal', 'Attestation'] })
  return stages
}

export type TApprover = { ids: number[]; deciders: number[]; admin: boolean }

/** who can act at a stage, or null when nobody can (the stage is skipped) */
export const stageApprovers = async (role: string, appraisal: PfAppraisal, cycle: PfCycle | null, transaction?: Transaction): Promise<TApprover | null> => {
  const d = (appraisal.data ?? {}) as Record<string, unknown>
  if (role === 'Reviewer') return d.reviewer_id ? { ids: [Number(d.reviewer_id)], deciders: [Number(d.reviewer_id)], admin: false } : null
  if (role === 'Countersigning Supervisor') {
    const lm = d.lm_id ? await performanceWorkflowData.employee.findByPk(Number(d.lm_id), { attributes: ['id', 'emp_direct_supervisor_name_id'], transaction }) : null
    const id = lm?.emp_direct_supervisor_name_id
    return id ? { ids: [id], deciders: [id], admin: false } : null
  }
  if (role === 'ARC') {
    const c = (cycle?.data ?? {}) as Record<string, unknown>
    const members = ((c.arc_members as { employee_id?: number | string; arc_role?: string }[] | undefined) ?? []).filter((m) => m.employee_id)
    if (!c.arc_enabled || !members.length) return null
    const chair = members.filter((m) => m.arc_role === 'chairperson').map((m) => Number(m.employee_id))
    const ids = members.map((m) => Number(m.employee_id))
    return { ids, deciders: chair.length ? chair : ids, admin: false }
  }
  if (role === 'Admin') return { ids: [], deciders: [], admin: true }
  return null
}

export const canAct = async (actorId: number, approvers: TApprover, transaction: Transaction) => approvers.ids.includes(actorId) || (approvers.admin && (await isHrAdmin(actorId, transaction)))
