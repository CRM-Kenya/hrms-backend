import { NextFunction, Request, Response } from 'express'
import { readWithoutTransaction } from '@/infrastructure/orm/sqlize'
import { orgScopeStorage } from '@/infrastructure/orm/sqlize/orgScope'
import {
  ADMIN_PANEL_MODULE_ID,
  adminOrganizationIds,
  hasModuleView,
  hrAdminAccess,
  isHrAdmin,
} from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/hrAdminAccess'
import { employeeOrganizationId } from '@/application/useCase/hrms/performanceOrganization'
import { HttpError } from '@/infrastructure/configs/commonDomains/httpError'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import {
  buildEmployeeAccessGuards,
  HR_ONLY_PROFILE_FIELDS,
} from './employeeAccessGuard'

/**
 * HRMS admin screens (policies, all requests, balances, settings ...): only HRMS admins
 * (same rule as the frontend HRMS menu) may call the route. Employee self-service routes
 * check ownership in their use cases instead.
 */
export const requireHrAdmin = async (req: Request, _res: Response, next: NextFunction) => {
  try {
    const employeeId = Number(req.user?.employee_id)
    const access = await hrAdminAccess(employeeId)
    if (!access.hrAdmin) {
      throw new HttpError({
        statusCode: StatusCodes.FORBIDDEN,
        message: { tag: 'Only HR can access this' },
        description: `Employee ${employeeId || '-'} cannot ${req.method} ${req.originalUrl}`,
      })
    }
    // the rest of the request sees only the employees of the organizations assigned to this admin
    orgScopeStorage.run({ organizationIds: access.organizationIds }, () => next())
  } catch (error) {
    next(error)
  }
}

/** Settings > System Control screens (approval workflows): HRMS admins and Admin Panel users */
const SYSTEM_CONTROL_DENIED = 'Only HR or system administrators can change this'

/** an HRMS admin works inside the organizations assigned to them; an Admin Panel user (not an HRMS admin) sees them all */
const systemControlAccess = async (employeeId: number) => {
  const { hrAdmin, organizationIds } = await hrAdminAccess(employeeId)
  const allowed = hrAdmin || (await hasModuleView(employeeId, ADMIN_PANEL_MODULE_ID))
  return { allowed, organizationIds: hrAdmin ? organizationIds : null }
}

export const requireSystemControl = async (req: Request, _res: Response, next: NextFunction) => {
  try {
    const employeeId = Number(req.user?.employee_id)
    const access = employeeId ? await systemControlAccess(employeeId) : { allowed: false, organizationIds: null }
    if (!access.allowed) {
      throw new HttpError({ statusCode: StatusCodes.FORBIDDEN, message: { tag: SYSTEM_CONTROL_DENIED }, description: `Employee ${employeeId || '-'} cannot ${req.method} ${req.originalUrl}` })
    }
    if (!access.organizationIds) return next()
    orgScopeStorage.run({ organizationIds: access.organizationIds }, () => next())
  } catch (error) {
    next(error)
  }
}

/** reading a master (workflows): an HRMS admin sees only the records of their organizations, everybody else is not limited */
export const scopeIfHrAdmin = async (req: Request, _res: Response, next: NextFunction) => {
  try {
    const employeeId = Number(req.user?.employee_id)
    const access = employeeId ? await hrAdminAccess(employeeId) : null
    const organizationIds = access?.hrAdmin ? access.organizationIds : null
    if (!organizationIds) return next()
    orgScopeStorage.run({ organizationIds }, () => next())
  } catch (error) {
    next(error)
  }
}

const employeeGuards = buildEmployeeAccessGuards(isHrAdmin, readWithoutTransaction, adminOrganizationIds, (organizationIds, next) => orgScopeStorage.run({ organizationIds }, next))

/** /hrms/employees/:employee_id/...: HRMS admins, or the employee themselves */
export const requireHrAdminOrSelf = employeeGuards.hrOrSelf

/** Profile update: employment status and confirmation date are HR only */
export const requireHrForProfileHrFields = employeeGuards.hrOnlyFields(
  HR_ONLY_PROFILE_FIELDS,
)

/** Extra profile fields: only HR may set the tags, health cover, pay group, login flag and remarks */
export const HR_ONLY_EXTRA_FIELDS = [
  'employee_tags',
  'corporate_health_benefits',
  'pay_group',
  'send_login_details',
  'remarks',
] as const
export const requireHrForExtraHrFields = employeeGuards.hrOnlyFields(HR_ONLY_EXTRA_FIELDS)

/** reading a list a whole company shares: an HRMS admin sees the records of their organizations, an employee those of their own */
export const scopeByViewer = async (req: Request, _res: Response, next: NextFunction) => {
  try {
    const employeeId = Number(req.user?.employee_id)
    if (!employeeId) return next()
    const access = await hrAdminAccess(employeeId)
    let organizationIds = access.organizationIds
    if (!access.hrAdmin) {
      const own = await employeeOrganizationId(employeeId)
      organizationIds = own ? [own] : []
    }
    orgScopeStorage.run({ organizationIds }, () => next())
  } catch (error) {
    next(error)
  }
}
