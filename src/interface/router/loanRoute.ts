import { RequestHandler, Router } from 'express'
import { validation } from '@/infrastructure/helpers/validator'
import { requireHrAdmin as hr } from '@/application/utils/middlewares/requireHrAdmin'
import { loanAccess, TLoanModule } from '@/application/utils/middlewares/requireLoanAccess'
import { TModuleAction } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/hrAdminAccess'
import * as c from '../controller/hrms/loanController'
import * as s from '../validation/hrms/loanSchema'

// HRMS > Loans (B201), mounted at /api/v1/hrms/loans.
// Every route needs two things, checked in this order: the permission of its Loans screen (module code, see
// db/loan_permissions.sql; the action follows the HTTP method unless the route names one) and then an HRMS admin,
// which also limits the request to the admin's organizations.
export const loanRoute = Router()

const guard = (modules: TLoanModule[], action?: TModuleAction): [RequestHandler, RequestHandler] => [loanAccess(modules, action), hr]
const policy = guard(['policy'])
const request = guard(['request'])
const repayment = guard(['repayment'])
const report = guard(['report'])
/** moves a loan on (decide, book, settle ...): the matrix action is "update", a decision is "approve" */
const update = (module: TLoanModule) => guard([module], 'canUpdate')
const approve = guard(['request'], 'canApprove')

// the lookups feed the policy form, the template form and the request filters
loanRoute.get('/lookups', ...guard(['policy', 'request']), c.loanLookups)
loanRoute.get('/dashboard', ...request, c.loanDashboard)

loanRoute.get('/policies', ...policy, c.loanPolicyList)
loanRoute.get('/policies/:id', ...policy, c.loanPolicyGet)
loanRoute.post('/policies', ...policy, validation(s.loanPolicySchema), c.loanPolicyCreate)
loanRoute.put('/policies/:id', ...policy, validation(s.loanPolicySchema), c.loanPolicyUpdate)
loanRoute.delete('/policies/:id', ...policy, c.loanPolicyDelete)

loanRoute.get('/templates', ...policy, c.loanTemplateList)
loanRoute.get('/templates/:id', ...policy, c.loanTemplateGet)
loanRoute.get('/templates/:id/preview', ...policy, c.loanTemplatePreview)
loanRoute.post('/templates', ...policy, validation(s.loanTemplateSchema), c.loanTemplateCreate)
loanRoute.put('/templates/:id', ...policy, validation(s.loanTemplateSchema), c.loanTemplateUpdate)
loanRoute.delete('/templates/:id', ...policy, c.loanTemplateDelete)

loanRoute.get('/requests', ...request, c.loanRequestList)
loanRoute.get('/requests/:id', ...request, c.loanRequestGet)
loanRoute.post('/requests/:id/decision', ...approve, validation(s.loanDecisionSchema), c.loanRequestDecision)
loanRoute.post('/requests/:id/book', ...update('request'), validation(s.loanBookSchema), c.loanBook)
loanRoute.post('/requests/:id/cancel-booking', ...update('request'), c.loanBookingCancel)
loanRoute.get('/requests/:id/schedule', ...request, c.loanSchedule)
loanRoute.get('/requests/:id/liquidation', ...request, c.loanLiquidationQuote)
loanRoute.post('/requests/:id/liquidate', ...update('request'), validation(s.loanLiquidateSchema), c.loanLiquidate)

loanRoute.get('/repayments', ...repayment, c.loanRepaymentList)
loanRoute.post('/repayments/deduct-month', ...update('repayment'), validation(s.loanDeductMonthSchema), c.loanDeductMonth)
loanRoute.post('/repayments/:id/paid', ...update('repayment'), validation(s.loanRepaymentPaidSchema), c.loanRepaymentPaid)

// the employee statement is a tab of Loan Reports
// (employee_id is a required query param of the generated type, so the handler is passed as a plain RequestHandler)
loanRoute.get('/statement', ...report, c.loanStatement as unknown as RequestHandler)
loanRoute.get('/reports/summary', ...report, c.loanReportSummary)
loanRoute.get('/reports/outstanding', ...report, c.loanReportOutstanding)
loanRoute.get('/reports/overdue', ...report, c.loanReportOverdue)
loanRoute.get('/reports/collections', ...report, c.loanReportCollections)

loanRoute.get('/offers', ...request, c.loanOfferList)
loanRoute.post('/offers/send', ...update('request'), validation(s.loanOffersSendSchema), c.loanOffersSend)
