import { NextFunction, Request, Response } from 'express'
import { Transaction } from 'sequelize'
import { readWithoutTransaction } from '@/infrastructure/orm/sqlize'
import { hasModuleAction, TModuleAction } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/hrAdminAccess'
import { Module } from '@/infrastructure/orm/sqlize/models/Module'
import { HttpError } from '@/infrastructure/configs/commonDomains/httpError'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import { TRunInTransaction } from './employeeAccessGuard'

/**
 * Permission codes of the HRMS Loans screens (db/loan_permissions.sql). The matrix of Settings > User Permissions
 * gives an employee, a job role or a designation view / create / update / delete / approve on each of them.
 * The routes use the guard below before the HR admin guard (which also limits the request to the admin's organizations),
 * so a loans call needs both: an HRMS admin who holds the permission of that screen.
 */
export const LOAN_MODULE_CODES = {
  policy: 'hrms.loans.policy', // Loan Policies and Loan Offer Settings
  request: 'hrms.loans.request', // dashboard, requests, offers, booking, early settlement
  repayment: 'hrms.loans.repayment',
  report: 'hrms.loans.report', // Loan Reports and the employee statement
} as const

export type TLoanModule = keyof typeof LOAN_MODULE_CODES

/** the action a request needs when the route does not say: reading is view, the rest follows the HTTP method */
export const actionOfMethod = (method: string): TModuleAction => {
  const m = method.toUpperCase()
  if (m === 'GET' || m === 'HEAD') return 'canView'
  if (m === 'PUT' || m === 'PATCH') return 'canUpdate'
  if (m === 'DELETE') return 'canDelete'
  return 'canCreate'
}

export type TLoanAccessLookups = {
  moduleIds: (codes: string[], transaction: Transaction) => Promise<Record<string, number>>
  hasAction: (employeeId: number, moduleId: number, action: TModuleAction, transaction: Transaction) => Promise<boolean>
}

const DENIED = 'You do not have permission for this Loans screen'

/** the database is injected, so the rule can be unit tested */
export const buildLoanAccessGuard = (lookups: TLoanAccessLookups, run: TRunInTransaction) => {
  const allowed = async (employeeId: number, modules: TLoanModule[], action: TModuleAction, transaction: Transaction) => {
    const codes = modules.map((m) => LOAN_MODULE_CODES[m])
    const ids = await lookups.moduleIds(codes, transaction)
    for (const code of codes) {
      const moduleId = ids[code]
      // a code that is not registered (db/loan_permissions.sql not run) gives nobody access
      if (moduleId && (await lookups.hasAction(employeeId, moduleId, action, transaction))) return true
    }
    return false
  }

  /** modules: the caller needs the action on at least one of them. action: leave out to follow the HTTP method */
  return (modules: TLoanModule[], action?: TModuleAction) => async (req: Request, _res: Response, next: NextFunction) => {
    try {
      const employeeId = Number(req.user?.employee_id) || 0
      const need = action ?? actionOfMethod(req.method)
      if (!employeeId || !(await run((transaction) => allowed(employeeId, modules, need, transaction)))) {
        throw new HttpError({
          statusCode: StatusCodes.FORBIDDEN,
          message: { tag: DENIED },
          description: `Employee ${employeeId || '-'} lacks ${need} on ${modules.join(', ')} for ${req.method} ${req.originalUrl}`,
        })
      }
      next()
    } catch (error) {
      next(error)
    }
  }
}

// the ids never change, so they are read once (only when all four codes exist)
let cached: Record<string, number> | null = null
const lookups: TLoanAccessLookups = {
  moduleIds: async (_codes, transaction) => {
    if (cached) return cached
    const rows = await Module.findAll({ where: { code: Object.values(LOAN_MODULE_CODES) }, attributes: ['id', 'code'], raw: true, transaction })
    const found = Object.fromEntries(rows.map((r) => [String(r.code), Number(r.id)]))
    if (Object.keys(found).length === Object.keys(LOAN_MODULE_CODES).length) cached = found
    return found
  },
  hasAction: hasModuleAction,
}

export const loanAccess = buildLoanAccessGuard(lookups, readWithoutTransaction)
