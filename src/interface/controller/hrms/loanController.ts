import { NextFunction, Request, Response } from 'express'
import { ParamsDictionary } from 'express-serve-static-core'
import { ParsedQs } from 'qs'
import {
  GetApiV1HrmsLoansRequestsIdLiquidationParams,
  GetApiV1HrmsLoansStatementParams,
  PostApiV1HrmsLoansRequestsIdLiquidateBody,
  GetApiV1HrmsLoansOffersParams,
  GetApiV1HrmsLoansPoliciesParams,
  GetApiV1HrmsLoansRequestsParams,
  GetApiV1HrmsLoansTemplatesParams,
  PostApiV1HrmsLoansOffersSendBody,
  GetApiV1HrmsLoansReportsCollectionsParams,
  GetApiV1HrmsLoansReportsOutstandingParams,
  GetApiV1HrmsLoansReportsOverdueParams,
  GetApiV1HrmsLoansReportsSummaryParams,
  GetApiV1HrmsLoansRepaymentsParams,
  PostApiV1HrmsLoansRepaymentsDeductMonthBody,
  PostApiV1HrmsLoansRepaymentsIdPaidBody,
  PostApiV1HrmsLoansRequestsIdBookBody,
  PostApiV1HrmsLoansRequestsIdDecisionBody,
  PostApiV1HrmsLoansPoliciesBody,
  PostApiV1HrmsLoansTemplatesBody,
  PutApiV1HrmsLoansPoliciesIdBody,
  PutApiV1HrmsLoansTemplatesIdBody,
} from '@/domain/types/models/api.schemas'
import * as loans from '@/application/useCase/hrms/loanUseCase'
import * as reports from '@/application/useCase/hrms/loanReportUseCase'
import * as booking from '@/application/useCase/hrms/loanBookingUseCase'
import * as liquidation from '@/application/useCase/hrms/loanLiquidationUseCase'
import * as loanSelf from '@/application/useCase/hrms/loanSelfUseCase'
import { MySqlApprovalRequestRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlApprovalRequestRepository'
import { MySqlHrNotificationRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlHrNotificationRepository'
import { MySqlLoanRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlLoanRepository'
import { badRequestError } from '@/application/useCase/hrms/employeeCommon'
import { queryNumber, runLeaveUseCase } from './leaveDeps'

// a request whose body and query are typed by the handler (helpers read any of them)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type TAnyReq = Request<ParamsDictionary, any, any, any>

const deps = { loanRepo: MySqlLoanRepository }
export const selfDeps = { loanRepo: MySqlLoanRepository, approvalRepo: MySqlApprovalRequestRepository, notificationRepo: MySqlHrNotificationRepository }

const actorOf = (req: TAnyReq) => Number(req.user?.employee_id)
const text = (value: unknown) =>
  typeof value === 'string' && value.trim() ? value.trim() : undefined
type TReq<B = unknown, Q = ParsedQs> = Request<ParamsDictionary, unknown, B, Q>
const run =
  <B = unknown, Q = ParsedQs>(
    work: (
      req: TReq<B, Q>,
      t: Parameters<Parameters<typeof runLeaveUseCase>[2]>[0],
    ) => Promise<unknown>,
  ) =>
  (req: TReq<B, Q>, res: Response, next: NextFunction) =>
    runLeaveUseCase(res, next, (t) => work(req, t))
const paging = (
  req: Request<
    ParamsDictionary,
    unknown,
    unknown,
    { page?: unknown; pageSize?: unknown; search?: unknown }
  >,
) => ({
  page: queryNumber(req.query.page) ?? 1,
  pageSize: queryNumber(req.query.pageSize) ?? 10,
  search: text(req.query.search),
})

export const loanLookups = run((_req, t) => loans.loanLookupsUseCase(deps, t))
export const loanDashboard = run((_req, t) =>
  loans.loanDashboardUseCase(deps, t),
)

export const loanPolicyList = run<unknown, GetApiV1HrmsLoansPoliciesParams>(
  (req, t) =>
    loans.loanPolicyListUseCase(
      deps,
      { ...paging(req), is_active: queryNumber(req.query.is_active) },
      t,
    ),
)
export const loanPolicyGet = run((req, t) =>
  loans.loanPolicyGetUseCase(deps, Number(req.params.id), t),
)
export const loanPolicyCreate = run<PostApiV1HrmsLoansPoliciesBody, ParsedQs>((req, t) =>
  loans.loanPolicySaveUseCase(deps, null, req.body, actorOf(req), t),
)
export const loanPolicyUpdate = run<PutApiV1HrmsLoansPoliciesIdBody, ParsedQs>((req, t) =>
  loans.loanPolicySaveUseCase(
    deps,
    Number(req.params.id),
    req.body,
    actorOf(req),
    t,
  ),
)
export const loanPolicyDelete = run((req, t) =>
  loans.loanPolicyDeleteUseCase(deps, Number(req.params.id), actorOf(req), t),
)

export const loanTemplateList = run<unknown, GetApiV1HrmsLoansTemplatesParams>(
  (req, t) => loans.loanTemplateListUseCase(deps, paging(req), t),
)
export const loanTemplateGet = run((req, t) =>
  loans.loanTemplateGetUseCase(deps, Number(req.params.id), t),
)
export const loanTemplateCreate = run<PostApiV1HrmsLoansTemplatesBody, ParsedQs>(
  (req, t) =>
    loans.loanTemplateSaveUseCase(deps, null, req.body, actorOf(req), t),
)
export const loanTemplateUpdate = run<PutApiV1HrmsLoansTemplatesIdBody, ParsedQs>(
  (req, t) =>
    loans.loanTemplateSaveUseCase(
      deps,
      Number(req.params.id),
      req.body,
      actorOf(req),
      t,
    ),
)
export const loanTemplateDelete = run((req, t) =>
  loans.loanTemplateDeleteUseCase(deps, Number(req.params.id), actorOf(req), t),
)
/** the page itself (HTML), with made-up values */
export const loanTemplatePreview = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { MySQLCommonRepository } = await import(
      '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
    )
    const html = await MySQLCommonRepository.wrapInWorkUnitCtx((t) =>
      loans.loanTemplatePreviewUseCase(deps, Number(req.params.id), t),
    )
    res.type('html').send(html)
  } catch (error) {
    next(error)
  }
}

const requestFilters = (
  req: TReq<
    unknown,
    GetApiV1HrmsLoansRequestsParams | GetApiV1HrmsLoansOffersParams
  >,
  offers: boolean,
) => ({
  ...paging(req),
  status: text(req.query.status),
  offer_status: text(req.query.offer_status),
  policy_id: queryNumber(req.query.policy_id),
  from: text(req.query.from),
  to: text(req.query.to),
  offers,
})
export const loanRequestList = run<unknown, GetApiV1HrmsLoansRequestsParams>(
  (req, t) => loans.loanRequestListUseCase(deps, requestFilters(req, false), t),
)
export const loanOfferList = run<unknown, GetApiV1HrmsLoansOffersParams>(
  (req, t) => loans.loanRequestListUseCase(deps, requestFilters(req, true), t),
)
export const loanRequestGet = run((req, t) =>
  loans.loanRequestGetUseCase(deps, Number(req.params.id), t),
)
export const loanOffersSend = run<PostApiV1HrmsLoansOffersSendBody, ParsedQs>(async (req, t) => {
  const result = await loans.loanOffersSendUseCase(deps, req.body.ids, actorOf(req), t)
  // the employees hear that their offer is ready
  await loanSelf.loanOffersSentNotifyUseCase(selfDeps, result.sent_ids, actorOf(req), t)
  return { sent: result.sent, skipped: result.skipped }
})
export const loanRequestDecision = run<PostApiV1HrmsLoansRequestsIdDecisionBody, ParsedQs>((req, t) =>
  loanSelf.loanRequestDecisionUseCase(selfDeps, Number(req.params.id), req.body, actorOf(req), t),
)

// booking and the repayment schedule
export const loanBook = run<PostApiV1HrmsLoansRequestsIdBookBody, ParsedQs>((req, t) => booking.loanBookUseCase(selfDeps, Number(req.params.id), req.body, actorOf(req), t))
export const loanSchedule = run((req, t) => booking.loanScheduleUseCase(selfDeps, Number(req.params.id), t))
export const loanRepaymentList = run<unknown, GetApiV1HrmsLoansRepaymentsParams>((req, t) =>
  booking.loanRepaymentListUseCase(selfDeps, { ...paging(req), month: text(req.query.month), status: text(req.query.status) }, t),
)
export const loanRepaymentPaid = run<PostApiV1HrmsLoansRepaymentsIdPaidBody, ParsedQs>((req, t) => booking.loanRepaymentPaidUseCase(selfDeps, Number(req.params.id), req.body, actorOf(req), t))
export const loanDeductMonth = run<PostApiV1HrmsLoansRepaymentsDeductMonthBody, ParsedQs>((req, t) => booking.loanDeductMonthUseCase(selfDeps, req.body, actorOf(req), t))
export const loanLiquidationQuote = run<unknown, GetApiV1HrmsLoansRequestsIdLiquidationParams>((req, t) =>
  liquidation.loanLiquidationQuoteUseCase(selfDeps, Number(req.params.id), text(req.query.month), t),
)
export const loanLiquidate = run<PostApiV1HrmsLoansRequestsIdLiquidateBody, ParsedQs>((req, t) =>
  liquidation.loanLiquidateUseCase(selfDeps, Number(req.params.id), text(req.body?.month), actorOf(req), t),
)
export const loanStatement = run<unknown, GetApiV1HrmsLoansStatementParams>((req, t) => {
  const employeeId = queryNumber(req.query.employee_id)
  if (!employeeId) throw badRequestError('Choose the employee')
  return liquidation.loanStatementUseCase(selfDeps, employeeId, { from: text(req.query.from), to: text(req.query.to) }, t)
})
export const loanBookingCancel = run((req, t) => booking.loanBookingCancelUseCase(selfDeps, Number(req.params.id), actorOf(req), t))

// reports
export const loanReportSummary = run<unknown, GetApiV1HrmsLoansReportsSummaryParams>((req, t) => reports.loanReportSummaryUseCase(deps, { from: text(req.query.from), to: text(req.query.to) }, t))
export const loanReportOutstanding = run<unknown, GetApiV1HrmsLoansReportsOutstandingParams>((req, t) =>
  reports.loanReportOutstandingUseCase(deps, { ...paging(req), policy_id: queryNumber(req.query.policy_id), all: queryNumber(req.query.all) === 1 }, t),
)
export const loanReportOverdue = run<unknown, GetApiV1HrmsLoansReportsOverdueParams>((req, t) => reports.loanReportOverdueUseCase(deps, { ...paging(req), all: queryNumber(req.query.all) === 1 }, t))
export const loanReportCollections = run<unknown, GetApiV1HrmsLoansReportsCollectionsParams>((req, t) =>
  reports.loanReportCollectionsUseCase(deps, { from: text(req.query.from), to: text(req.query.to) }, t),
)
