import { NextFunction, Request, Response } from 'express'
import { ParamsDictionary } from 'express-serve-static-core'
import { ParsedQs } from 'qs'
import {
  GetApiV1HrmsMyLoansCalculateParams,
  GetApiV1HrmsMyLoansRequestsIdLiquidationParams,
  GetApiV1HrmsMyLoansStatementParams,
  GetApiV1HrmsMyLoansGuarantorsParams,
  GetApiV1HrmsMyLoansRequestsParams,
  PostApiV1HrmsMyLoansRequestsBody,
  PostApiV1HrmsMyLoansRequestsIdOfferResponseBody,
} from '@/domain/types/models/api.schemas'
import * as booking from '@/application/useCase/hrms/loanBookingUseCase'
import * as liquidation from '@/application/useCase/hrms/loanLiquidationUseCase'
import * as loanSelf from '@/application/useCase/hrms/loanSelfUseCase'
import { queryNumber, runLeaveUseCase } from './leaveDeps'
import { selfDeps } from './loanController'

// Self Service > My Loans: every call is about the signed-in employee, never about someone else
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type TAnyReq = Request<ParamsDictionary, any, any, any>
const me = (req: TAnyReq) => Number(req.user?.employee_id)
const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : undefined)
type TReq<B = unknown, Q = ParsedQs> = Request<ParamsDictionary, unknown, B, Q>
const run =
  <B = unknown, Q = ParsedQs>(work: (req: TReq<B, Q>, t: Parameters<Parameters<typeof runLeaveUseCase>[2]>[0]) => Promise<unknown>) =>
  (req: TReq<B, Q>, res: Response, next: NextFunction) =>
    runLeaveUseCase(res, next, (t) => work(req, t))

export const myLoanPolicies = run((req, t) => loanSelf.myLoanPoliciesUseCase(selfDeps, me(req), t))
export const myLoanCalculate = run<unknown, GetApiV1HrmsMyLoansCalculateParams>((req, t) => loanSelf.myLoanCalculateUseCase(selfDeps, me(req), req.query, t))
export const myLoanGuarantors = run<unknown, GetApiV1HrmsMyLoansGuarantorsParams>((req, t) => loanSelf.myLoanGuarantorsUseCase(selfDeps, me(req), text(req.query.search) ?? '', t))
export const myLoanList = run<unknown, GetApiV1HrmsMyLoansRequestsParams>((req, t) =>
  loanSelf.myLoanListUseCase(selfDeps, me(req), { page: queryNumber(req.query.page) ?? 1, pageSize: queryNumber(req.query.pageSize) ?? 10, status: text(req.query.status) }, t),
)
export const myLoanSchedule = run((req, t) => booking.loanScheduleUseCase(selfDeps, Number(req.params.id), t, me(req)))
export const myLoanApply = run<PostApiV1HrmsMyLoansRequestsBody, ParsedQs>((req, t) => loanSelf.myLoanApplyUseCase(selfDeps, me(req), req.body, t))
export const myLoanGet = run((req, t) => loanSelf.myLoanGetUseCase(selfDeps, Number(req.params.id), me(req), t))
export const myLoanCancel = run((req, t) => loanSelf.myLoanCancelUseCase(selfDeps, Number(req.params.id), me(req), t))
export const myLoanOfferResponse = run<PostApiV1HrmsMyLoansRequestsIdOfferResponseBody, ParsedQs>((req, t) =>
  loanSelf.myLoanOfferResponseUseCase(selfDeps, Number(req.params.id), me(req), req.body, t),
)

/** the offer letter itself (HTML) */
export const myLoanOffer = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { MySQLCommonRepository } = await import('@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository')
    const html = await MySQLCommonRepository.wrapInWorkUnitCtx((t) => loanSelf.myLoanOfferUseCase(selfDeps, Number(req.params.id), Number(req.user?.employee_id), t))
    res.type('html').send(html)
  } catch (error) {
    next(error)
  }
}
export const myLoanLiquidationQuote = run<unknown, GetApiV1HrmsMyLoansRequestsIdLiquidationParams>((req, t) =>
  liquidation.loanLiquidationQuoteUseCase(selfDeps, Number(req.params.id), text(req.query.month), t, me(req)),
)
export const myLoanStatement = run<unknown, GetApiV1HrmsMyLoansStatementParams>((req, t) =>
  liquidation.loanStatementUseCase(selfDeps, me(req), { from: text(req.query.from), to: text(req.query.to) }, t),
)
