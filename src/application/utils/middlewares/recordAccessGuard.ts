import { NextFunction, Request, Response } from 'express'
import { Transaction } from 'sequelize'
import { HttpError } from '@/infrastructure/configs/commonDomains/httpError'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import { TRunInTransaction } from './employeeAccessGuard'

/**
 * Access rules of the payroll and legacy leave APIs. A caller gets through when one rule of the route holds:
 *  - they are the employee the request is about (their own payslip, leave ...);
 *  - they are that employee's direct supervisor;
 *  - they are an HRMS admin;
 *  - they hold one of the permission modules of the screens that use the route (same rule as the menu).
 * The database is injected, so the rules can be unit tested.
 */
export type TRecordKind = 'payroll' | 'leaveRequest' | 'leavePlan'

export type TAccessLookups = {
  isHr: (employeeId: number, transaction: Transaction) => Promise<boolean>
  hasModule: (employeeId: number, moduleIds: number[], transaction: Transaction) => Promise<boolean>
  isSupervisorOf: (supervisorId: number, employeeId: number, transaction: Transaction) => Promise<boolean>
  ownerOf: (kind: TRecordKind, id: number, transaction: Transaction) => Promise<number | undefined>
}

export type TRule = {
  modules?: number[]
  hr?: boolean
  /** employee the request is about */
  subject?: (req: Request, lookups: TAccessLookups, transaction: Transaction) => Promise<number | undefined> | number | undefined
  self?: boolean
  supervisor?: boolean
}

export const fromParam =
  (name: string): TRule['subject'] =>
  (req) =>
    Number(req.params[name]) || undefined

/** owner of the record named by :id */
export const ownerOfRecord =
  (kind: TRecordKind): TRule['subject'] =>
  (req, lookups, transaction) => {
    const id = Number(req.params['id'])
    return id ? lookups.ownerOf(kind, id, transaction) : undefined
  }

/** lists filtered by ?emp_id / ?approver_id: the filter names the caller. Without a filter the list is everyone's */
export const fromListFilter: TRule['subject'] = (req) => {
  const { emp_id, approver_id } = req.query as { emp_id?: string; approver_id?: string }
  return Number(emp_id ?? approver_id) || undefined
}

export const buildRecordAccessGuard = (lookups: TAccessLookups, run: TRunInTransaction) => {
  const allowed = async (req: Request, actorId: number, rule: TRule, transaction: Transaction) => {
    if (rule.subject && (rule.self || rule.supervisor)) {
      const subject = await rule.subject(req, lookups, transaction)
      if (subject) {
        if (rule.self && subject === actorId) return true
        if (rule.supervisor && (await lookups.isSupervisorOf(actorId, subject, transaction))) return true
      }
    }
    if (rule.hr && (await lookups.isHr(actorId, transaction))) return true
    return rule.modules?.length ? lookups.hasModule(actorId, rule.modules, transaction) : false
  }

  return (rule: TRule) => async (req: Request, _res: Response, next: NextFunction) => {
    try {
      const actorId = Number(req.user?.employee_id) || 0
      if (!actorId || !(await run((transaction) => allowed(req, actorId, rule, transaction)))) {
        throw new HttpError({
          statusCode: StatusCodes.FORBIDDEN,
          message: { tag: 'You do not have access to this information' },
          description: `Employee ${actorId || '-'} cannot ${req.method} ${req.originalUrl}`,
        })
      }
      next()
    } catch (error) {
      next(error)
    }
  }
}
