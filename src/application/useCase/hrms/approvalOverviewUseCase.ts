import { Op, Transaction, WhereOptions } from 'sequelize'
import { ApprovalRequest } from '@/infrastructure/orm/sqlize/models/ApprovalRequest'
import { ApprovalRequestStep } from '@/infrastructure/orm/sqlize/models/ApprovalRequestStep'
import { ApprovalWorkflow } from '@/infrastructure/orm/sqlize/models/ApprovalWorkflow'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { Module } from '@/infrastructure/orm/sqlize/models/Module'

const STATUSES = ['pending', 'approved', 'declined', 'cancelled', 'bypassed'] as const

export type TApprovalOverviewQuery = { status?: string; module_id?: number; search?: string; page: number; pageSize: number }

/**
 * Approval Workflow app > Approval Requests: every request that went through a workflow (all modules), newest first.
 * Read only: acting on a request stays in the module it belongs to (e.g. Leave Approvals).
 */
export const approvalOverviewUseCase = async (q: TApprovalOverviewQuery, transaction: Transaction) => {
  const where: WhereOptions = { is_current: 1 }
  if (q.status && (STATUSES as readonly string[]).includes(q.status)) Object.assign(where, { status: q.status })
  if (q.module_id) Object.assign(where, { module_id: q.module_id })

  const search = q.search?.trim()
  const requesterWhere = search ? { [Op.or]: [{ employee_name: { [Op.like]: `%${search}%` } }, { code: { [Op.like]: `%${search}%` } }] } : undefined

  const [{ rows, count }, counts, modules] = await Promise.all([
    ApprovalRequest.findAndCountAll({
      where,
      include: [
        { model: ApprovalWorkflow, attributes: ['id', 'name'] },
        { model: Module, attributes: ['id', 'name'] },
        { model: Employee, as: 'requester', attributes: ['id', 'code', 'employee_name'], where: requesterWhere, required: Boolean(requesterWhere) },
      ],
      order: [['submitted_at', 'DESC'], ['id', 'DESC']],
      limit: q.pageSize,
      offset: (q.page - 1) * q.pageSize,
      distinct: true,
      transaction,
    }),
    ApprovalRequest.findAll({ where: { is_current: 1 }, attributes: ['status'], raw: true, transaction }),
    ApprovalRequest.findAll({ where: { is_current: 1 }, attributes: ['module_id'], group: ['module_id'], include: [{ model: Module, attributes: ['id', 'name'] }], transaction }),
  ])

  const ids = rows.map((r) => r.id)
  const steps = ids.length ? await ApprovalRequestStep.findAll({ where: { approval_request_id: { [Op.in]: ids } }, order: [['step_order', 'ASC']], transaction }) : []
  const approverIds = [...new Set(steps.map((s) => s.approver_id).filter((v): v is number => Boolean(v)))]
  const people = approverIds.length ? await Employee.findAll({ where: { id: { [Op.in]: approverIds } }, attributes: ['id', 'employee_name'], raw: true, transaction }) : []
  const nameOf = new Map(people.map((p) => [Number(p.id), p.employee_name]))

  const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0])) as Record<string, number>
  counts.forEach((c) => {
    byStatus[c.status] = (byStatus[c.status] ?? 0) + 1
  })

  return {
    total: count,
    page: q.page,
    pageSize: q.pageSize,
    counts: byStatus,
    modules: modules.map((m) => ({ id: m.module_id, name: m.module?.name ?? `Module ${m.module_id}` })),
    rows: rows.map((r) => {
      const own = steps.filter((s) => s.approval_request_id === r.id)
      const current = own.find((s) => s.step_order === r.current_step_order)
      return {
        id: r.id,
        module: r.module?.name ?? null,
        entity_type: r.entity_type,
        entity_id: r.entity_id,
        requester_id: r.requester_id,
        requester_name: r.requester?.employee_name ?? null,
        requester_code: r.requester?.code ?? null,
        workflow_id: r.workflow_id,
        workflow_name: r.workflow?.name ?? null,
        status: r.status,
        current_step: r.status === 'pending' ? (current?.step_label ?? null) : null,
        current_approver: r.status === 'pending' && current?.approver_id ? (nameOf.get(current.approver_id) ?? null) : null,
        steps_done: own.filter((s) => s.status === 'approved').length,
        steps_total: own.filter((s) => s.status !== 'skipped').length,
        submitted_at: r.submitted_at,
        completed_at: r.completed_at,
      }
    }),
  }
}
