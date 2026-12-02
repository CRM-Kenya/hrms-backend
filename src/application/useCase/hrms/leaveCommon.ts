import { HttpError } from '@/infrastructure/configs/commonDomains/httpError'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import { LeaveRuleError } from '@/application/utils/common/leaveCalculationUtils'
import { badRequestError } from './employeeCommon'

export { badRequestError, conflictError, notFoundError } from './employeeCommon'

/** Generated list query params (api.schemas) with the page defaults applied by the controller */
export type TPaged<P extends { page?: number; pageSize?: number }> = Omit<P, 'page' | 'pageSize'> & { page: number; pageSize: number }

/** m_module.code of the leave module registry (seeded in 3_ddl.sql) */
export const LEAVE_MODULE_CODES = {
  policy: 'hrms.leave.policy',
  request: 'hrms.leave.request',
  plan: 'hrms.leave.plan',
  balance: 'hrms.leave.balance',
  adjustment: 'hrms.leave.adjustment',
  settings: 'hrms.leave.settings',
} as const

/** approval_requests.entity_type of leave records */
export const LEAVE_ENTITY = {
  request: 'leave_request',
  plan: 'leave_plans',
} as const

export type TLeaveEntityType = (typeof LEAVE_ENTITY)[keyof typeof LEAVE_ENTITY]

/** notification_templates.event_key of the leave module (seeded in 3_ddl.sql) */
export const LEAVE_EVENTS = {
  approvalPending: 'leave.request.approval_pending',
  approved: 'leave.request.approved',
  declined: 'leave.request.declined',
  cancelled: 'leave.request.cancelled',
  rerouted: 'leave.request.rerouted',
  nudge: 'leave.request.nudge',
  reminder: 'leave.request.reminder',
  reliefRequest: 'leave.relief_officer.request',
  reliefAccepted: 'leave.relief_officer.accepted',
  reliefDeclined: 'leave.relief_officer.declined',
  commencement: 'leave.commencement',
  resumption: 'leave.resumption',
  resumptionSubmitted: 'leave.resumption.submitted',
  reservedDays: 'leave.days.reserved',
  additionalDays: 'leave.days.additional',
  blockedDays: 'leave.days.blocked',
  planApprovalPending: 'leave.plan.approval_pending',
  planApproved: 'leave.plan.approved',
  planDeclined: 'leave.plan.declined',
} as const

/**
 * Front-end pages the leave notifications open (the record id travels as the notification entity_id,
 * the header passes it in the navigation state, so the paths carry no id).
 * request / plans / resumption: the approver's inbox (line managers are not HR, so not the HRMS pages).
 */
export const LEAVE_FRONT_URLS = {
  request: 'self-services/leave/approvals',
  myRequests: 'self-services/leave',
  reliefRequests: 'self-services/leave/relief-requests',
  plans: 'self-services/leave/approvals',
  balances: 'self-services/leave',
  resumption: 'self-services/leave/approvals',
} as const

export const forbiddenError = (tag: string, description?: string) =>
  new HttpError({
    statusCode: StatusCodes.FORBIDDEN,
    message: { tag },
    description: description ?? tag,
  })

/** Runs a calculation and converts a broken leave rule into a 400 response */
export const withLeaveRules = <T>(fn: () => T): T => {
  try {
    return fn()
  } catch (error) {
    if (error instanceof LeaveRuleError) throw badRequestError(error.message)
    throw error
  }
}

export const currentYear = () => new Date().getFullYear()
