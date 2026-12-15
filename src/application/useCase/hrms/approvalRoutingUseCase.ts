import { Transaction } from 'sequelize'
import { ApprovalRoutingRule } from '@/infrastructure/orm/sqlize/models/ApprovalRoutingRule'
import { ApprovalWorkflow } from '@/infrastructure/orm/sqlize/models/ApprovalWorkflow'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { HrPolicy } from '@/infrastructure/orm/sqlize/models/HrPolicy'
import { badRequestError, notFoundError } from './employeeCommon'

/** Request facts a rule can look at */
export type TRoutingContext = {
  employee: { emp_department_id?: number | null; emp_designation_id?: number | null; paygrade_id?: number | null; job_role_id?: number | null }
  policyId?: number | null
  days?: number | null
}

/** Workflow used when neither a routing rule nor the policy gives one (db/seed_people_culture_workflow.sql) */
export const DEFAULT_WORKFLOW_NAME = 'People & Culture'

/** Modules that can use routing rules (m_module.code) */
export const ROUTING_MODULES = [{ code: 'hrms.leave.request', label: 'Leave request' }]

type TRuleBody = {
  module_code: string
  name: string
  priority?: number
  workflow_id: number
  policy_id?: number | null
  min_days?: number | null
  max_days?: number | null
  department_id?: number | null
  designation_id?: number | null
  paygrade_id?: number | null
  job_role_id?: number | null
  is_active?: boolean | number
}

const num = (v: unknown) => (v === null || v === undefined || v === '' ? null : Number(v))

/** The table is created by db/approval_routing_setup.sql: until it exists every request uses the policy workflow */
const isMissingTable = (error: unknown) => (error as { original?: { code?: string } })?.original?.code === 'ER_NO_SUCH_TABLE'

export const ruleMatches = (rule: Pick<ApprovalRoutingRule, 'policy_id' | 'min_days' | 'max_days' | 'department_id' | 'designation_id' | 'paygrade_id' | 'job_role_id'>, ctx: TRoutingContext) => {
  const same = (want: number | null | undefined, have: number | null | undefined) => want == null || Number(want) === Number(have ?? -1)
  if (!same(rule.policy_id, ctx.policyId)) return false
  if (!same(rule.department_id, ctx.employee.emp_department_id)) return false
  if (!same(rule.designation_id, ctx.employee.emp_designation_id)) return false
  if (!same(rule.paygrade_id, ctx.employee.paygrade_id)) return false
  if (!same(rule.job_role_id, ctx.employee.job_role_id)) return false
  if (rule.min_days != null || rule.max_days != null) {
    if (ctx.days == null) return false
    if (rule.min_days != null && ctx.days < Number(rule.min_days)) return false
    if (rule.max_days != null && ctx.days > Number(rule.max_days)) return false
  }
  return true
}

/**
 * Workflow for a request: the first matching active rule (lowest priority number), else the fallback (the policy workflow).
 * `ruleId` tells which rule decided, null when the fallback was used.
 */
export const resolveApprovalWorkflow = async (
  moduleCode: string,
  ctx: TRoutingContext,
  fallbackWorkflowId: number | null,
  transaction: Transaction,
): Promise<{ workflowId: number | null; ruleId: number | null; ruleName: string | null; source: 'rule' | 'policy' | 'default' | 'none' }> => {
  let rules: ApprovalRoutingRule[] = []
  try {
    rules = await ApprovalRoutingRule.findAll({
      where: { module_code: moduleCode, is_active: 1 },
      include: [{ model: ApprovalWorkflow, attributes: ['id', 'is_active'], required: true, where: { is_active: 1 } }],
      order: [['priority', 'ASC'], ['id', 'ASC']],
      transaction,
    })
  } catch (error) {
    if (!isMissingTable(error)) throw error
  }
  const hit = rules.find((r) => ruleMatches(r, ctx))
  if (hit) return { workflowId: hit.workflow_id, ruleId: hit.id, ruleName: hit.name, source: 'rule' }
  if (fallbackWorkflowId) return { workflowId: fallbackWorkflowId, ruleId: null, ruleName: null, source: 'policy' }
  // no policy workflow and no rule: the request goes to People & Culture
  const standard = await ApprovalWorkflow.findOne({ where: { name: DEFAULT_WORKFLOW_NAME, is_active: 1 }, attributes: ['id'], transaction })
  return { workflowId: standard?.id ?? null, ruleId: null, ruleName: null, source: standard ? 'default' : 'none' }
}

const validate = async (body: TRuleBody, transaction: Transaction) => {
  if (!ROUTING_MODULES.some((m) => m.code === body.module_code)) throw badRequestError('This module does not support routing rules')
  const workflow = await ApprovalWorkflow.findByPk(body.workflow_id, { attributes: ['id', 'is_active'], transaction })
  if (!workflow) throw badRequestError('Approval workflow not found')
  if (!workflow.is_active) throw badRequestError('Select an active approval workflow')
  const min = num(body.min_days)
  const max = num(body.max_days)
  if (min != null && max != null && max < min) throw badRequestError('Maximum days must not be below the minimum days')
  if (body.policy_id && !(await HrPolicy.count({ where: { id: body.policy_id, policy_type: 'leave' }, transaction }))) throw badRequestError('Leave policy not found')
  const filled = [body.policy_id, min, max, body.department_id, body.designation_id, body.paygrade_id, body.job_role_id].some((v) => v != null)
  if (!filled) throw badRequestError('Add at least one condition, or set the workflow on the leave policy instead')
}

const toData = (body: TRuleBody, userId: number | undefined) => ({
  module_code: body.module_code,
  name: body.name.trim(),
  priority: body.priority ?? 100,
  workflow_id: body.workflow_id,
  policy_id: num(body.policy_id),
  min_days: num(body.min_days),
  max_days: num(body.max_days),
  department_id: num(body.department_id),
  designation_id: num(body.designation_id),
  paygrade_id: num(body.paygrade_id),
  job_role_id: num(body.job_role_id),
  is_active: body.is_active === undefined ? 1 : body.is_active ? 1 : 0,
  updated_by: userId,
})

export const routingRuleListUseCase = async (moduleCode: string, transaction: Transaction) => {
  try {
    const rows = await ApprovalRoutingRule.findAll({
      where: { module_code: moduleCode },
      include: [{ model: ApprovalWorkflow, attributes: ['id', 'name'] }],
      order: [['priority', 'ASC'], ['id', 'ASC']],
      transaction,
    })
    return { modules: ROUTING_MODULES, rows: rows.map((r) => ({ ...r.get({ plain: true }), workflow_name: r.workflow?.name ?? null })) }
  } catch (error) {
    if (isMissingTable(error)) return { modules: ROUTING_MODULES, rows: [], setup_pending: true }
    throw error
  }
}

export const routingRuleCreateUseCase = async (body: TRuleBody, userId: number | undefined, transaction: Transaction) => {
  await validate(body, transaction)
  const rule = await ApprovalRoutingRule.create({ ...toData(body, userId), created_by: userId } as never, { transaction })
  return { id: rule.id }
}

export const routingRuleEditUseCase = async (id: number, body: TRuleBody, userId: number | undefined, transaction: Transaction) => {
  const rule = await ApprovalRoutingRule.findByPk(id, { transaction })
  if (!rule) throw notFoundError('Routing rule', id)
  await validate(body, transaction)
  await rule.update(toData(body, userId) as never, { transaction })
  return { success: true }
}

export const routingRuleDeleteUseCase = async (id: number, transaction: Transaction) => {
  const removed = await ApprovalRoutingRule.destroy({ where: { id }, transaction })
  if (!removed) throw notFoundError('Routing rule', id)
  return { success: true }
}

/** "Which workflow would this request get?" for the rules screen */
export const routingRuleTestUseCase = async (
  input: { module_code: string; employee_id: number; policy_id?: number | null; days?: number | null },
  transaction: Transaction,
) => {
  const employee = await Employee.findByPk(input.employee_id, { attributes: ['id', 'employee_name', 'emp_department_id', 'emp_designation_id', 'paygrade_id', 'job_role_id'], raw: true, transaction })
  if (!employee) throw notFoundError('Employee', input.employee_id)
  const policy = input.policy_id ? await HrPolicy.findByPk(input.policy_id, { attributes: ['id', 'title', 'approval_workflow_id'], transaction }) : null
  const resolved = await resolveApprovalWorkflow(input.module_code, { employee, policyId: input.policy_id ?? null, days: input.days ?? null }, policy?.approval_workflow_id ?? null, transaction)
  const workflow = resolved.workflowId ? await ApprovalWorkflow.findByPk(resolved.workflowId, { attributes: ['id', 'name'], transaction }) : null
  return {
    employee_name: employee.employee_name,
    workflow_id: workflow?.id ?? null,
    workflow_name: workflow?.name ?? null,
    rule_id: resolved.ruleId,
    rule_name: resolved.ruleName,
    source: resolved.source,
  }
}

