import { RequisitionRequest } from '@/infrastructure/orm/sqlize/models/RequisitionRequest'
import { RequisitionTransaction } from '@/infrastructure/orm/sqlize/models/RequisitionTransaction'
import { ApprovalRequest } from '@/infrastructure/orm/sqlize/models/ApprovalRequest'
import { ApprovalRequestStep } from '@/infrastructure/orm/sqlize/models/ApprovalRequestStep'
import { ApprovalWorkflow } from '@/infrastructure/orm/sqlize/models/ApprovalWorkflow'
import { HrComment } from '@/infrastructure/orm/sqlize/models/HrComment'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { EmployeeContract } from '@/infrastructure/orm/sqlize/models/EmployeeContract'
import { TRequisitionPolicyType } from './mySqlRequisitionPolicyRepoPort'

export type TRequisitionStatus = RequisitionRequest['status']

export type TRequisitionListFilters = {
  request_type?: TRequisitionPolicyType
  status?: TRequisitionStatus
  recall_status?: RequisitionRequest['recall_status']
  policy_id?: number
  employee_id?: number
  from?: string
  to?: string
  search?: string
  page: number
  pageSize: number
}

export type TRequisitionCreate = Pick<
  RequisitionRequest,
  | 'request_type'
  | 'policy_id'
  | 'employee_id'
  | 'amount'
  | 'currency_id'
  | 'description'
  | 'form_values'
  | 'attachments'
  | 'request_date'
  | 'overtime_hours'
  | 'status'
  | 'applied_at'
>

/** approver of a role step: employees matching the step's department / designation / job role */
export type TStepRole = {
  department_id: number | null
  designation_id: number | null
  job_role_id: number | null
}

export type TApprovalStepCreate = Pick<
  ApprovalRequestStep,
  | 'workflow_step_id'
  | 'step_order'
  | 'step_label'
  | 'approver_id'
  | 'is_optional'
>

export type TDateRange = { from?: string; to?: string }

export type mySqlRequisitionRequestRepoPort<T> = {
  list: (
    filters: TRequisitionListFilters,
    transaction: T,
  ) => Promise<{ rows: RequisitionRequest[]; count: number }>
  /** request with policy (details, custom fields), employee, currency, attached employees and transactions */
  getSingle: (id: number, transaction: T) => Promise<RequisitionRequest | null>
  create: (
    data: TRequisitionCreate,
    userId: number,
    transaction: T,
  ) => Promise<RequisitionRequest>
  update: (
    id: number,
    data: Partial<RequisitionRequest>,
    userId: number | undefined,
    transaction: T,
  ) => Promise<void>
  saveAttachedEmployees: (
    requestId: number,
    employeeIds: number[],
    transaction: T,
  ) => Promise<void>
  /** employee with department, designation, job role, paygrade, supervisor and current contract / bank details */
  getEmployee: (id: number, transaction: T) => Promise<Employee | null>
  /** current contract (annual gross salary, contract type and dates for letter shortcodes) */
  getCurrentContract: (
    employeeId: number,
    transaction: T,
  ) => Promise<EmployeeContract | null>
  findExistingEmployeeIds: (ids: number[], transaction: T) => Promise<number[]>
  getModuleId: (code: string, transaction: T) => Promise<number | null>
  getWorkflow: (id: number, transaction: T) => Promise<ApprovalWorkflow | null>
  getDepartmentHod: (
    departmentId: number,
    transaction: T,
  ) => Promise<number | null>
  createApproval: (
    data: Pick<
      ApprovalRequest,
      | 'workflow_id'
      | 'module_id'
      | 'entity_type'
      | 'entity_id'
      | 'policy_id'
      | 'requester_id'
      | 'initiated_by'
      | 'current_step_order'
      | 'submitted_at'
    >,
    steps: TApprovalStepCreate[],
    userId: number,
    transaction: T,
  ) => Promise<ApprovalRequest>
  /** current approval cycle of a record with its steps (approver / acted by names) and workflow comment settings */
  getApproval: (
    entityType: string,
    entityId: number,
    transaction: T,
  ) => Promise<ApprovalRequest | null>
  updateApproval: (
    id: number,
    data: Partial<ApprovalRequest>,
    transaction: T,
  ) => Promise<void>
  updateApprovalStep: (
    id: number,
    data: Partial<ApprovalRequestStep>,
    transaction: T,
  ) => Promise<void>
  /** active employees who can act on a role step */
  findRoleCandidates: (
    role: TStepRole,
    transaction: T,
  ) => Promise<{ id: number; employee_name: string }[]>
  /** HR users: view access on the HR module, by employee or by designation / job role */
  isHrAdmin: (employeeId: number, transaction: T) => Promise<boolean>
  listComments: (
    entityType: string,
    entityId: number,
    transaction: T,
  ) => Promise<HrComment[]>
  addComment: (
    entityType: string,
    entityId: number,
    employeeId: number,
    comment: string,
    transaction: T,
  ) => Promise<HrComment>
  createTransaction: (
    data: Partial<RequisitionTransaction>,
    userId: number | undefined,
    transaction: T,
  ) => Promise<RequisitionTransaction>
  listTransactions: (
    filters: {
      page: number
      pageSize: number
      search?: string
      payment_method?: string
      from?: string
      to?: string
    },
    transaction: T,
  ) => Promise<{ rows: RequisitionTransaction[]; count: number }>
  /** approved / paid amount of an employee under a policy in a period */
  sumUsedAmount: (
    employeeId: number,
    policyId: number,
    range: TDateRange,
    transaction: T,
  ) => Promise<number>
  dashboard: (
    range: TDateRange,
    transaction: T,
  ) => Promise<{
    counts: { request_type: string; status: string; total: number }[]
    transactions: { total: number; amount: number }
    per_policy: {
      policy_id: number
      title: string
      policy_type: string
      total: number
    }[]
    amount_per_month: { month: string; amount: number; total: number }[]
    departments: {
      department_id: number | null
      name: string | null
      total: number
      amount: number
    }[]
  }>
}
