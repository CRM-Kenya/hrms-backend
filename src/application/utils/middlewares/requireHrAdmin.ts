import { NextFunction, Request, Response } from 'express'
import { Transaction } from 'sequelize'
import { wrapInTransaction } from '@/infrastructure/orm/sqlize'
import {
  isHrAdmin,
  isSystemControlUser,
} from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/hrAdminAccess'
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
      next()
    } catch (error) {
      next(error)
    }
  }

export const requireHrAdmin = requireAccess(
  isHrAdmin,
  'Only HR can access this',
)

/** Settings > System Control screens (approval workflows): HRMS admins and Admin Panel users */
export const requireSystemControl = requireAccess(
  isSystemControlUser,
  'Only HR or system administrators can change this',
)

const employeeGuards = buildEmployeeAccessGuards(isHrAdmin, wrapInTransaction)

/** /hrms/employees/:employee_id/...: HRMS admins, or the employee themselves */
export const requireHrAdminOrSelf = employeeGuards.hrOrSelf

/** Profile update: pay grade, employment status and confirmation date are HR only */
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
