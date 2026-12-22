import { NextFunction, Request, Response } from 'express'
import { Transaction } from 'sequelize'
import { wrapInTransaction } from '@/infrastructure/orm/sqlize'
import { orgScopeStorage } from '@/infrastructure/orm/sqlize/orgScope'
import {
  adminOrganizationIds,
  isHrAdmin,
  isSystemControlUser,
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
const requireAccess =
  (
    check: (employeeId: number, transaction: Transaction) => Promise<boolean>,
    tag: string,
    scoped = false,
  ) =>
  async (req: Request, _res: Response, next: NextFunction) => {
    try {
      const employeeId = Number(req.user?.employee_id)
      const allowed = employeeId
        ? await wrapInTransaction((transaction) =>
            check(employeeId, transaction),
          )
        : false
      if (!allowed) {
        throw new HttpError({
          statusCode: StatusCodes.FORBIDDEN,
          message: { tag },
          description: `Employee ${employeeId || '-'} cannot ${req.method} ${
            req.originalUrl
          }`,
        })
      }
      if (!scoped) return next()
      // the rest of the request sees only the employees of the organizations assigned to this admin
      const organizationIds = await wrapInTransaction((transaction) => adminOrganizationIds(employeeId, transaction))
      orgScopeStorage.run({ organizationIds }, () => next())
    } catch (error) {
      next(error)
    }
  }

export const requireHrAdmin = requireAccess(
  isHrAdmin,
  'Only HR can access this',
  true,
)

/** Settings > System Control screens (approval workflows): HRMS admins and Admin Panel users */
const SYSTEM_CONTROL_DENIED = 'Only HR or system administrators can change this'

/** an HRMS admin works inside the organizations assigned to them; an Admin Panel user (not an HRMS admin) sees them all */
const systemControlAccess = async (employeeId: number) =>
  wrapInTransaction(async (transaction) => {
    const hrAdmin = await isHrAdmin(employeeId, transaction)
    const allowed = hrAdmin || (await isSystemControlUser(employeeId, transaction))
    return { allowed, organizationIds: hrAdmin ? await adminOrganizationIds(employeeId, transaction) : null }
  })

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
    const organizationIds = employeeId
      ? await wrapInTransaction(async (transaction) => ((await isHrAdmin(employeeId, transaction)) ? adminOrganizationIds(employeeId, transaction) : null))
      : null
    if (!organizationIds) return next()
    orgScopeStorage.run({ organizationIds }, () => next())
  } catch (error) {
    next(error)
  }
}

const employeeGuards = buildEmployeeAccessGuards(isHrAdmin, wrapInTransaction, adminOrganizationIds, (organizationIds, next) => orgScopeStorage.run({ organizationIds }, next))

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
    const organizationIds = await wrapInTransaction(async (transaction) => {
      if (await isHrAdmin(employeeId, transaction)) return adminOrganizationIds(employeeId, transaction)
      const own = await employeeOrganizationId(employeeId, transaction)
      return own ? [own] : []
    })
    orgScopeStorage.run({ organizationIds }, () => next())
  } catch (error) {
    next(error)
  }
}
