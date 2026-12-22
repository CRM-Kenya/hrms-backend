import { Op, Sequelize, Transaction, WhereOptions } from 'sequelize'
import {
  mySqlApprovalRequestRepoPort,
  TApprovalRoleFilter,
} from '@/application/port/mysql/hrms/mySqlApprovalRequestRepoPort'
import { ApprovalRequest } from '@/infrastructure/orm/sqlize/models/ApprovalRequest'
import { ApprovalRequestStep } from '@/infrastructure/orm/sqlize/models/ApprovalRequestStep'
import { ApprovalWorkflow } from '@/infrastructure/orm/sqlize/models/ApprovalWorkflow'
import { ApprovalWorkflowStep } from '@/infrastructure/orm/sqlize/models/ApprovalWorkflowStep'
import { ApprovalDelegation } from '@/infrastructure/orm/sqlize/models/ApprovalDelegation'
import { HrAudienceTarget } from '@/infrastructure/orm/sqlize/models/HrAudienceTarget'
import { Module } from '@/infrastructure/orm/sqlize/models/Module'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import { MJobRoles } from '@/infrastructure/orm/sqlize/models/MJobRoles'
import { LeaveRequest } from '@/infrastructure/orm/sqlize/models/LeaveRequest'
import { MLeaveStatus } from '@/infrastructure/orm/sqlize/models/MLeaveStatus'
import { listHrAdminIds } from './hrAdminAccess'

const STEP_OWNER = 'approval_request_steps'
const CANDIDATE = 'candidate'

const employeeName = (as: string) => ({ model: Employee, as, attributes: ['id', 'code', 'employee_name', 'profile_image'] })

const stepsInclude = {
  model: ApprovalRequestStep,
  as: 'approval_request_steps',
  separate: true,
  order: [['step_order', 'ASC']] as [string, string][],
  include: [employeeName('approver'), employeeName('acted_by_ref'), employeeName('rerouted_from'), employeeName('rerouted_by_ref')],
}

export const MySqlApprovalRequestRepository: mySqlApprovalRequestRepoPort<Transaction> = {
  findModuleIdByCode: async (code: string, transaction: Transaction) => {
    const module = await Module.findOne({ where: { code }, attributes: ['id'], transaction })
    return module?.id ?? null
  },

  getWorkflowWithSteps: async (workflowId: number, transaction: Transaction) => {
    return ApprovalWorkflow.findByPk(workflowId, {
      include: [
        {
          model: ApprovalWorkflowStep,
          as: 'approval_workflow_steps',
          where: { is_active: 1 },
          required: false,
          include: [
            { model: Department, as: 'department', attributes: ['id', 'name'] },
            { model: Designation, as: 'designation', attributes: ['id', 'name'] },
            { model: MJobRoles, as: 'job_role', attributes: ['id', 'name'] },
            { model: Employee, as: 'employee', attributes: ['id', 'employee_name'] },
          ],
        },
      ],
      order: [[{ model: ApprovalWorkflowStep, as: 'approval_workflow_steps' }, 'step_order', 'ASC']],
      transaction,
    })
  },

  getEmployee: async (id: number, transaction: Transaction) => {
    const employee = await Employee.findByPk(id, {
      attributes: ['id', 'employee_name', 'emp_direct_supervisor_name_id', 'emp_department_id', 'emp_designation_id', 'job_role_id', 'partner_employee_id', 'emp_doc_sponsor_id'],
      raw: true,
      transaction,
    })
    return employee
      ? {
          id: employee.id,
          employee_name: employee.employee_name,
          emp_direct_supervisor_name_id: employee.emp_direct_supervisor_name_id ?? null,
          emp_department_id: employee.emp_department_id ?? null,
          emp_designation_id: employee.emp_designation_id ?? null,
          job_role_id: employee.job_role_id ?? null,
          partner_employee_id: employee.partner_employee_id ?? null,
          organization_id: employee.emp_doc_sponsor_id ?? null,
        }
      : null
  },

  getEmployeeNames: async (ids: number[], transaction: Transaction) => {
    if (!ids.length) return []
    return Employee.findAll({
      where: { id: { [Op.in]: ids } },
      attributes: ['id', 'employee_name', 'code'],
      raw: true,
      transaction,
    })
  },

  findDepartmentHod: async (departmentId: number, transaction: Transaction) => {
    const department = await Department.findByPk(departmentId, { attributes: ['id', 'hod_employee_id'], transaction })
    return department?.hod_employee_id ?? null
  },

  findEmployeesByRole: async (filter: TApprovalRoleFilter, transaction: Transaction) => {
    const where: WhereOptions<Employee> = { is_active: 1 }
    if (filter.department_id) Object.assign(where, { emp_department_id: filter.department_id })
    if (filter.designation_id) Object.assign(where, { emp_designation_id: filter.designation_id })
    if (filter.job_role_id) Object.assign(where, { job_role_id: filter.job_role_id })
    const rows = await Employee.findAll({ where, attributes: ['id'], raw: true, transaction })
    return rows.map((r) => r.id)
  },

  findEmployeesByDesignationNames: async (patterns: string[], transaction: Transaction) => {
    if (!patterns.length) return []
    const rows = await Employee.findAll({
      where: { is_active: 1 },
      attributes: ['id'],
      include: [
        {
          model: Designation,
          as: 'empDesignation',
          attributes: [],
          required: true,
          where: { [Op.or]: patterns.map((pattern) => ({ name: { [Op.like]: pattern } })) },
        },
      ],
      raw: true,
      transaction,
    })
    return rows.map((r) => r.id)
  },

  findDelegatorsOf: async (delegateId: number, moduleId: number | null, date: string, transaction: Transaction) => {
    const rows = await ApprovalDelegation.findAll({
      where: {
        delegate_id: delegateId,
        is_active: 1,
        start_date: { [Op.lte]: date },
        end_date: { [Op.gte]: date },
        ...(moduleId ? { [Op.or]: [{ module_id: null }, { module_id: moduleId }] } : {}),
      },
      attributes: ['delegator_id'],
      raw: true,
      transaction,
    })
    return [...new Set(rows.map((r) => r.delegator_id))]
  },

  findCandidateStepIds: async (employeeId: number, transaction: Transaction) => {
    const rows = await HrAudienceTarget.findAll({
      where: { owner_type: STEP_OWNER, purpose: CANDIDATE, target_type: 'employee', target_id: employeeId },
      attributes: ['owner_id'],
      raw: true,
      transaction,
    })
    return rows.map((r) => r.owner_id)
  },

  getStepCandidates: async (stepIds: number[], transaction: Transaction) => {
    if (!stepIds.length) return []
    const rows = await HrAudienceTarget.findAll({
      where: { owner_type: STEP_OWNER, purpose: CANDIDATE, owner_id: { [Op.in]: stepIds } },
      attributes: ['owner_id', 'target_id'],
      raw: true,
      transaction,
    })
    return rows.map((r) => ({ step_id: r.owner_id, employee_id: Number(r.target_id) }))
  },

  closeCurrent: async (entityType: string, entityId: number, transaction: Transaction) => {
    await ApprovalRequest.update(
      { is_current: 0 },
      { where: { entity_type: entityType, entity_id: entityId, is_current: 1 }, transaction },
    )
  },

  createRequest: async (input, transaction: Transaction) => {
    return ApprovalRequest.create({ ...input, is_current: 1 }, { transaction })
  },

  createSteps: async (approvalRequestId: number, steps, transaction: Transaction) => {
    // created one after another: queries of one transaction share a single connection
    for (const { candidate_ids, ...step } of steps) {
      const created = await ApprovalRequestStep.create({ ...step, approval_request_id: approvalRequestId }, { transaction })
      if (candidate_ids.length) {
        await HrAudienceTarget.bulkCreate(
          candidate_ids.map((employeeId) => ({
            owner_type: STEP_OWNER,
            owner_id: created.id,
            purpose: CANDIDATE,
            target_type: 'employee' as const,
            target_id: employeeId,
          })),
          { transaction },
        )
      }
    }
  },

  getCurrent: async (entityType: string, entityId: number, transaction: Transaction) => {
    return ApprovalRequest.findOne({
      where: { entity_type: entityType, entity_id: entityId, is_current: 1 },
      include: [stepsInclude, { model: ApprovalWorkflow, as: 'workflow' }],
      order: [['id', 'DESC']],
      transaction,
    })
  },

  getCurrentForEntities: async (entityType: string, entityIds: number[], transaction: Transaction) => {
    if (!entityIds.length) return []
    return ApprovalRequest.findAll({
      where: { entity_type: entityType, entity_id: { [Op.in]: entityIds }, is_current: 1 },
      include: [stepsInclude],
      transaction,
    })
  },

  updateRequest: async (id: number, input, transaction: Transaction) => {
    await ApprovalRequest.update(input, { where: { id }, transaction })
  },

  updateStep: async (id: number, input, transaction: Transaction) => {
    await ApprovalRequestStep.update(input, { where: { id }, transaction })
  },

  listPendingSteps: async ({ approverIds, candidateStepIds, entityTypes, page, pageSize }, transaction: Transaction) => {
    const approverConditions: WhereOptions<ApprovalRequestStep>[] = []
    if (approverIds.length) approverConditions.push({ approver_id: { [Op.in]: approverIds } })
    if (candidateStepIds.length) approverConditions.push({ approver_id: null, id: { [Op.in]: candidateStepIds } })
    if (!approverConditions.length) return { rows: [], count: 0 }

    return ApprovalRequestStep.findAndCountAll({
      where: {
        status: 'pending',
        [Op.or]: approverConditions,
        [Op.and]: [Sequelize.where(Sequelize.col('approval_request.current_step_order'), Op.eq, Sequelize.col('ApprovalRequestStep.step_order'))],
      },
      include: [
        {
          model: ApprovalRequest,
          as: 'approval_request',
          required: true,
          where: { status: 'pending', is_current: 1, entity_type: { [Op.in]: entityTypes } },
          include: [employeeName('requester')],
        },
      ],
      order: [['created_at', 'ASC']],
      offset: (page - 1) * pageSize,
      limit: pageSize,
      transaction,
    })
  },

  listStepsForReminder: async (entityTypes: string[], transaction: Transaction) => {
    return ApprovalRequestStep.findAll({
      where: {
        status: 'pending',
        approver_id: { [Op.ne]: null },
        [Op.and]: [Sequelize.where(Sequelize.col('approval_request.current_step_order'), Op.eq, Sequelize.col('ApprovalRequestStep.step_order'))],
      },
      include: [
        {
          model: ApprovalRequest,
          as: 'approval_request',
          required: true,
          where: { status: 'pending', is_current: 1, entity_type: { [Op.in]: entityTypes } },
          include: [{ model: ApprovalWorkflow, as: 'workflow', required: true, where: { reminder_enabled: 1 } }],
        },
      ],
      transaction,
    })
  },

  filterActiveEmployeeIds: async (ids: number[], transaction: Transaction) => {
    if (!ids.length) return []
    const rows = await Employee.findAll({ where: { id: { [Op.in]: ids }, is_active: 1 }, attributes: ['id'], raw: true, transaction })
    return rows.map((r) => r.id)
  },

  findEmployeesOnLeave: async (ids: number[], date: string, transaction: Transaction) => {
    if (!ids.length) return []
    const approved = (await MLeaveStatus.findAll({ attributes: ['id', 'name'], raw: true, transaction })).filter((s) => /^approv/i.test(s.name.trim()))
    if (!approved.length) return []
    const rows = await LeaveRequest.findAll({
      where: {
        emp_id: { [Op.in]: ids },
        status_id: { [Op.in]: approved.map((s) => s.id) },
        from_date: { [Op.lte]: date },
        to_date: { [Op.gte]: date },
      },
      attributes: ['emp_id', 'relief_officer_id'],
      raw: true,
      transaction,
    })
    return rows.map((r) => ({ employee_id: r.emp_id, relief_officer_id: r.relief_officer_id ?? null }))
  },

  findHrAdminIds: (transaction: Transaction, organizationId?: number) => listHrAdminIds(transaction, organizationId),

  filterEmployeeIdsByOrganization: async (ids: number[], organizationId: number, transaction: Transaction) => {
    if (!ids.length) return []
    const rows = await Employee.findAll({ where: { id: { [Op.in]: ids }, emp_doc_sponsor_id: organizationId }, attributes: ['id'], raw: true, transaction })
    return rows.map((r) => r.id)
  },
}
