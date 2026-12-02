import { NextFunction, Request, Response } from 'express'
import { Transaction } from 'sequelize'
import { wrapInTransaction } from '@/infrastructure/orm/sqlize'
import { isHrAdmin, isSystemControlUser } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/hrAdminAccess'
import { HttpError } from '@/infrastructure/configs/commonDomains/httpError'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'

/**
 * HRMS admin screens (policies, all requests, balances, settings ...): only HRMS admins
 * (same rule as the frontend HRMS menu) may call the route. Employee self-service routes
 * check ownership in their use cases instead.
 */
const requireAccess =
  (check: (employeeId: number, transaction: Transaction) => Promise<boolean>, tag: string) =>
  async (req: Request, _res: Response, next: NextFunction) => {
    try {
      const employeeId = Number(req.user?.employee_id)
      const allowed = employeeId ? await wrapInTransaction((transaction) => check(employeeId, transaction)) : false
      if (!allowed) {
        throw new HttpError({
          statusCode: StatusCodes.FORBIDDEN,
          message: { tag },
          description: `Employee ${employeeId || '-'} cannot ${req.method} ${req.originalUrl}`,
        })
      }
      next()
    } catch (error) {
      next(error)
    }
  }

export const requireHrAdmin = requireAccess(isHrAdmin, 'Only HR can access this')

/** Settings > System Control screens (approval workflows): HRMS admins and Admin Panel users */
export const requireSystemControl = requireAccess(isSystemControlUser, 'Only HR or system administrators can change this')
