import { FindAndCountOptions, Includeable, Op, Transaction, WhereOptions } from 'sequelize'
import { mySqlWorkflowRepoPort, TWorkflowStepReference } from '@/application/port/mysql/hrms/mySqlWorkflowRepoPort'
import {
  PostApiV1HrmsWorkflowsBody,
  PostApiV1HrmsWorkflowsBodyStepsItem,
  PutApiV1HrmsWorkflowsIdBody,
} from '@/domain/types/models/api.schemas'
import { ApprovalWorkflow } from '@/infrastructure/orm/sqlize/models/ApprovalWorkflow'
import { ApprovalWorkflowStep } from '@/infrastructure/orm/sqlize/models/ApprovalWorkflowStep'
import { ApprovalRequest } from '@/infrastructure/orm/sqlize/models/ApprovalRequest'
import { ApprovalRequestStep } from '@/infrastructure/orm/sqlize/models/ApprovalRequestStep'
import { HrPolicy } from '@/infrastructure/orm/sqlize/models/HrPolicy'
import { HrLetterTemplate } from '@/infrastructure/orm/sqlize/models/HrLetterTemplate'
import { HrModuleSetting } from '@/infrastructure/orm/sqlize/models/HrModuleSetting'
import { HrExitPolicyInitiator } from '@/infrastructure/orm/sqlize/models/HrExitPolicyInitiator'
import { HrLoanPolicyDetail } from '@/infrastructure/orm/sqlize/models/HrLoanPolicyDetail'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import { MJobRoles } from '@/infrastructure/orm/sqlize/models/MJobRoles'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'

const referenceModels = {
  department: Department,
  designation: Designation,
  job_role: MJobRoles,
  employee: Employee,
}

export const MySqlWorkflowRepository: mySqlWorkflowRepoPort<Transaction> = {
  create: async (input: PostApiV1HrmsWorkflowsBody, transaction: Transaction) => {
    return ApprovalWorkflow.create({ ...input }, { transaction })
  },

  edit: async (id: number, input: PutApiV1HrmsWorkflowsIdBody, transaction: Transaction) => {
    await ApprovalWorkflow.update({ ...input }, { where: { id }, transaction })
  },

  list: async (options: FindAndCountOptions) => {
    return ApprovalWorkflow.findAndCountAll(options)
  },

  getSingle: async (id: number, include, transaction: Transaction) => {
    return ApprovalWorkflow.findByPk(id, { include: include as Includeable[], transaction })
  },

  findByName: async (name: string, transaction: Transaction, excludeId?: number) => {
    const where: WhereOptions<ApprovalWorkflow> = excludeId ? { name, id: { [Op.ne]: excludeId } } : { name }
    return ApprovalWorkflow.findOne({ where, transaction })
  },

  listActive: async (transaction: Transaction) => {
    return ApprovalWorkflow.findAll({
      where: { is_active: 1 },
      attributes: ['id', 'name'],
      order: [['name', 'ASC']],
      transaction,
    })
  },

  saveSteps: async (
    workflowId: number,
    steps: PostApiV1HrmsWorkflowsBodyStepsItem[],
    userId: number | undefined,
    transaction: Transaction,
  ) => {
    const existing = await ApprovalWorkflowStep.findAll({ where: { workflow_id: workflowId }, transaction })
    const existingByOrder = new Map(existing.map((s) => [s.step_order, s]))

    for (const [index, step] of steps.entries()) {
      const stepOrder = index + 1
      const current = existingByOrder.get(stepOrder)
      if (current) {
        await current.update({ ...step, is_active: 1, updated_by: userId }, { transaction })
      } else {
        await ApprovalWorkflowStep.create(
          { ...step, workflow_id: workflowId, step_order: stepOrder, is_active: 1, created_by: userId },
          { transaction },
        )
      }
    }

    const removed = existing.filter((s) => s.step_order > steps.length)
    if (!removed.length) return
    const usedIds = new Set(
      (
        await ApprovalRequestStep.findAll({
          where: { workflow_step_id: { [Op.in]: removed.map((s) => s.id) } },
          attributes: ['workflow_step_id'],
          raw: true,
          transaction,
        })
      ).map((r) => r.workflow_step_id),
    )
    const deactivateIds = removed.filter((s) => usedIds.has(s.id)).map((s) => s.id)
    const deleteIds = removed.filter((s) => !usedIds.has(s.id)).map((s) => s.id)
    if (deactivateIds.length) {
      await ApprovalWorkflowStep.update(
        { is_active: 0, updated_by: userId },
        { where: { id: { [Op.in]: deactivateIds } }, transaction },
      )
    }
    if (deleteIds.length) {
      await ApprovalWorkflowStep.destroy({ where: { id: { [Op.in]: deleteIds } }, transaction })
    }
  },

  findExistingReferenceIds: async (reference: TWorkflowStepReference, ids: number[], transaction: Transaction) => {
    if (!ids.length) return []
    const rows = await (referenceModels[reference] as unknown as {
      findAll: (options: object) => Promise<{ id: number }[]>
    }).findAll({
      where: { id: { [Op.in]: ids } },
      attributes: ['id'],
      raw: true,
      transaction,
    })
    return rows.map((r) => r.id)
  },

  countUsages: async (id: number, transaction: Transaction) => {
    // counted one after another: queries of one transaction share a single connection
    let total = 0
    total += await ApprovalRequest.count({ where: { workflow_id: id }, transaction })
    total += await HrPolicy.count({ where: { approval_workflow_id: id }, transaction })
    total += await HrLetterTemplate.count({ where: { approval_workflow_id: id }, transaction })
    total += await HrModuleSetting.count({ where: { approval_workflow_id: id }, transaction })
    total += await HrExitPolicyInitiator.count({ where: { approval_workflow_id: id }, transaction })
    total += await HrLoanPolicyDetail.count({ where: { booking_approval_workflow_id: id }, transaction })
    return total
  },

  delete: async (id: number, transaction: Transaction) => {
    await ApprovalWorkflowStep.destroy({ where: { workflow_id: id }, transaction })
    return ApprovalWorkflow.destroy({ where: { id }, transaction })
  },
}
