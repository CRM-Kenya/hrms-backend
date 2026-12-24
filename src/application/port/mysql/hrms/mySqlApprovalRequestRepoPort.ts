import { ApprovalRequest } from '@/infrastructure/orm/sqlize/models/ApprovalRequest'
import { ApprovalRequestStep } from '@/infrastructure/orm/sqlize/models/ApprovalRequestStep'
import { ApprovalWorkflow } from '@/infrastructure/orm/sqlize/models/ApprovalWorkflow'

export type TApprovalEmployee = {
  id: number
  employee_name: string
  emp_direct_supervisor_name_id: number | null
  emp_department_id: number | null
  emp_designation_id: number | null
  job_role_id: number | null
  /** Partner responsible for the employee (employees.partner_employee_id) */
  partner_employee_id?: number | null
  /** organization of the employee (employees.emp_doc_sponsor_id): admins only approve for their assigned organizations */
  organization_id?: number | null
}

export type TApprovalRoleFilter = {
  department_id?: number | null
  designation_id?: number | null
  job_role_id?: number | null
}

export type TApprovalRequestCreate = Pick<
  ApprovalRequest,
  'workflow_id' | 'module_id' | 'entity_type' | 'entity_id' | 'policy_id' | 'requester_id' | 'initiated_by' | 'current_step_order' | 'status' | 'submitted_at' | 'completed_at' | 'created_by'
>

export type TApprovalStepCreate = Pick<
  ApprovalRequestStep,
  'workflow_step_id' | 'step_order' | 'step_label' | 'approver_id' | 'status' | 'is_optional'
> &
  Partial<Pick<ApprovalRequestStep, 'rerouted_from_id'>> & {
  /** Employees who may claim a role step (stored in hr_audience_targets, purpose = candidate) */
  candidate_ids: number[]
}

export type TApprovalRequestUpdate = Partial<Pick<ApprovalRequest, 'current_step_order' | 'status' | 'completed_at' | 'is_current' | 'updated_by'>>

export type TApprovalStepUpdate = Partial<
  Pick<
    ApprovalRequestStep,
    | 'approver_id'
    | 'status'
    | 'comment'
    | 'acted_by'
    | 'acted_at'
    | 'rerouted_from_id'
    | 'rerouted_by'
    | 'reminder_count'
    | 'last_reminded_at'
    | 'nudge_count'
    | 'last_nudged_at'
  >
>

export type TPendingApprovalQuery = {
  approverIds: number[]
  candidateStepIds: number[]
  entityTypes: string[]
  page: number
  pageSize: number
}

export type mySqlApprovalRequestRepoPort<T> = {
  findModuleIdByCode: (code: string, transaction: T) => Promise<number | null>
  /** Workflow with its active steps (ordered) and step reference names */
  getWorkflowWithSteps: (workflowId: number, transaction: T) => Promise<ApprovalWorkflow | null>
  getEmployee: (id: number, transaction: T) => Promise<TApprovalEmployee | null>
  getEmployeeNames: (ids: number[], transaction: T) => Promise<{ id: number; employee_name: string; code: string }[]>
  findDepartmentHod: (departmentId: number, transaction: T) => Promise<number | null>
  /** Active employees matching every given filter */
  findEmployeesByRole: (filter: TApprovalRoleFilter, transaction: T) => Promise<number[]>
  /** Active employees whose designation name matches one of the LIKE patterns */
  findEmployeesByDesignationNames: (patterns: string[], transaction: T) => Promise<number[]>
  /** Approvers who delegated their approvals to the employee for the module on the date */
  findDelegatorsOf: (delegateId: number, moduleId: number | null, date: string, transaction: T) => Promise<number[]>
  /** Step ids the employee may claim as a candidate */
  findCandidateStepIds: (employeeId: number, transaction: T) => Promise<number[]>
  getStepCandidates: (stepIds: number[], transaction: T) => Promise<{ step_id: number; employee_id: number }[]>
  closeCurrent: (entityType: string, entityId: number, transaction: T) => Promise<void>
  createRequest: (input: TApprovalRequestCreate, transaction: T) => Promise<ApprovalRequest>
  createSteps: (approvalRequestId: number, steps: TApprovalStepCreate[], transaction: T) => Promise<void>
  /** Current approval cycle of a record with its ordered steps (approver names included) */
  getCurrent: (entityType: string, entityId: number, transaction: T) => Promise<ApprovalRequest | null>
  getCurrentForEntities: (entityType: string, entityIds: number[], transaction: T) => Promise<ApprovalRequest[]>
  updateRequest: (id: number, input: TApprovalRequestUpdate, transaction: T) => Promise<void>
  updateStep: (id: number, input: TApprovalStepUpdate, transaction: T) => Promise<void>
  /** Pending current steps the employee can act on */
  listPendingSteps: (query: TPendingApprovalQuery, transaction: T) => Promise<{ rows: ApprovalRequestStep[]; count: number }>
  /** Pending current steps of workflows with reminders enabled */
  listStepsForReminder: (entityTypes: string[], transaction: T) => Promise<ApprovalRequestStep[]>
  /** The given employees that are still active (inactive employees cannot approve) */
  filterActiveEmployeeIds: (ids: number[], transaction: T) => Promise<number[]>
  /** Employees of the list on approved leave on the date, with the relief officer of that leave */
  findEmployeesOnLeave: (ids: number[], date: string, transaction: T) => Promise<{ employee_id: number; relief_officer_id: number | null }[]>
  /** Active HRMS admins (fallback approvers when auto re-route finds nobody) */
  /** active HRMS admins; with an organization, only the admins System Control assigned to it */
  findHrAdminIds: (transaction: T, organizationId?: number) => Promise<number[]>
  /** the employees (of the ids) who belong to the organization */
  filterEmployeeIdsByOrganization: (ids: number[], organizationId: number, transaction: T) => Promise<number[]>
}
