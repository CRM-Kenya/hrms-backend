import { NextFunction, Request, Response } from 'express'
import { Transaction } from 'sequelize'
import { HttpError } from '@/infrastructure/configs/commonDomains/httpError'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'

/**
 * Access rules of the HRMS employee APIs (/hrms/employees/:employee_id/...):
 *  - an HRMS admin may read and change any employee;
 *  - an employee may read and change only their own records (Self Service > My Profile);
 *  - HR-owned fields (employment status, confirmation date) and document verification are HR only.
 *
 * The decision logic does not touch the database: the HR check and the transaction runner are injected,
 * so the rules can be unit tested.
 */
/** the organizations assigned to an HRMS admin, to scope the rest of the request */
export type TOrgIds = (employeeId: number, transaction: Transaction) => Promise<number[]>
export type TIsHrCheck = (
  employeeId: number,
  transaction: Transaction,
) => Promise<boolean>
export type TRunInTransaction = <T>(
  work: (transaction: Transaction) => Promise<T>,
) => Promise<T>

const forbidden = (tag: string, req: Request) =>
  new HttpError({
    statusCode: StatusCodes.FORBIDDEN,
    message: { tag },
    description: `Employee ${req.user?.employee_id ?? '-'} cannot ${
      req.method
    } ${req.originalUrl}`,
  })

/** Profile fields only HR may change (an employee must not confirm or re-grade themselves) */
export const HR_ONLY_PROFILE_FIELDS = [
  'employment_status',
  'confirmation_date',
] as const

export const buildEmployeeAccessGuards = (
  isHr: TIsHrCheck,
  run: TRunInTransaction,
  orgIds?: TOrgIds,
  scope?: <T>(organizationIds: number[], next: () => T) => T,
) => {
  const actorOf = (req: Request) => Number(req.user?.employee_id) || 0

  const checkHr = (actorId: number) =>
    actorId
      ? run((transaction) => isHr(actorId, transaction))
      : Promise.resolve(false)

  /** HRMS admin, or the employee named in the :employee_id path parameter */
  const hrOrSelf = async (req: Request, _res: Response, next: NextFunction) => {
    try {
      const actorId = actorOf(req)
      if (!actorId)
        throw forbidden('Only HR or the employee can access this', req)
      if (actorId === Number(req.params.employee_id)) return next()
      if (!(await checkHr(actorId)))
        throw forbidden('Only HR or the employee can access this', req)
      if (!orgIds || !scope) return next()
      const organizationIds = await run((transaction) => orgIds(actorId, transaction))
      scope(organizationIds, () => next())
    } catch (error) {
      next(error)
    }
  }

  /** Blocks a non-HR caller that sends one of the HR-owned fields in the body */
  const hrOnlyFields =
    (fields: readonly string[]) =>
    async (req: Request, _res: Response, next: NextFunction) => {
      try {
        const body = (req.body ?? {}) as Record<string, unknown>
        const sent = fields.filter((field) => body[field] !== undefined)
        if (!sent.length) return next()
        if (!(await checkHr(actorOf(req)))) {
          throw forbidden(`Only HR can change: ${sent.join(', ')}`, req)
        }
        next()
      } catch (error) {
        next(error)
      }
    }

  return { hrOrSelf, hrOnlyFields }
}
