import { HrLoanPolicy } from '@/infrastructure/orm/sqlize/models/HrLoanPolicy'
import { HrLoanOfferTemplate } from '@/infrastructure/orm/sqlize/models/HrLoanOfferTemplate'
import { HrLoanRequest } from '@/infrastructure/orm/sqlize/models/HrLoanRequest'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { HrLoanRepayment } from '@/infrastructure/orm/sqlize/models/HrLoanRepayment'

export type TLoanPaging = { page: number; pageSize: number; search?: string }
export type TLoanRequestFilters = TLoanPaging & { status?: string; offer_status?: string; policy_id?: number; offers?: boolean; from?: string; to?: string }
export type TRepaymentFilters = TLoanPaging & { month?: string; status?: string }
export type TLoanPortfolio = { loans: number; amount: number; interest: number; outstanding: number }
export type TRepaymentTotals = { due_amount: number; paid_amount: number; overdue_amount: number; overdue_installments: number }
export type TMonthlyDisbursement = { month: string; loans: number; amount: number }
export type TMonthlyCollection = { month: string; installments: number; paid_installments: number; expected: number; collected: number }
export type TLoanInstallmentStats = { loan_request_id: number; paid: number; due: number; next_due_month: string | null; last_paid_on: string | null }
export type TLoanRef = { id: number; name: string }
export type TLoanStatusTotal = { status: string; n: number; amount: number }
export type TLoanPolicyTotal = { name: string | null; requests: number; amount: number }

/** B201 Loan Management: loan policies, offer letter templates and loan requests */
export type mySqlLoanRepoPort<T> = {
  // lists of the forms and filters
  activePolicyRefs: (transaction: T) => Promise<TLoanRef[]>
  activeTemplateRefs: (transaction: T) => Promise<TLoanRef[]>
  designationRefs: (transaction: T) => Promise<TLoanRef[]>
  activeWorkflowRefs: (transaction: T) => Promise<TLoanRef[]>
  /** the workflow (id, is_active) or null */
  findWorkflow: (id: number, transaction: T) => Promise<{ id: number; is_active: number } | null>

  // offer letter templates
  listTemplates: (paging: TLoanPaging, transaction: T) => Promise<{ rows: HrLoanOfferTemplate[]; count: number }>
  findTemplate: (id: number, transaction: T) => Promise<HrLoanOfferTemplate | null>
  findActiveTemplate: (id: number, transaction: T) => Promise<HrLoanOfferTemplate | null>
  findActiveTemplateByName: (name: string, organizationId: number | null, ignoreId: number | null, transaction: T) => Promise<HrLoanOfferTemplate | null>
  createTemplate: (data: Partial<HrLoanOfferTemplate>, transaction: T) => Promise<HrLoanOfferTemplate>
  updateTemplate: (row: HrLoanOfferTemplate, data: Partial<HrLoanOfferTemplate>, transaction: T) => Promise<HrLoanOfferTemplate>
  countActivePoliciesOfTemplate: (templateId: number, transaction: T) => Promise<number>

  // loan policies
  listPolicies: (filters: TLoanPaging & { is_active?: number }, transaction: T) => Promise<{ rows: HrLoanPolicy[]; count: number }>
  findPolicy: (id: number, transaction: T) => Promise<HrLoanPolicy | null>
  findActivePolicyByName: (name: string, organizationId: number | null, ignoreId: number | null, transaction: T) => Promise<HrLoanPolicy | null>
  createPolicy: (data: Partial<HrLoanPolicy>, transaction: T) => Promise<HrLoanPolicy>
  updatePolicy: (row: HrLoanPolicy, data: Partial<HrLoanPolicy>, transaction: T) => Promise<HrLoanPolicy>
  destroyPolicy: (row: HrLoanPolicy, transaction: T) => Promise<void>
  countRequestsOfPolicy: (policyId: number, transaction: T) => Promise<number>

  // loan requests and offers
  listRequests: (filters: TLoanRequestFilters, transaction: T) => Promise<{ rows: HrLoanRequest[]; count: number }>
  findRequest: (id: number, transaction: T) => Promise<HrLoanRequest | null>
  findRequests: (ids: number[], transaction: T) => Promise<HrLoanRequest[]>
  updateRequest: (row: HrLoanRequest, data: Partial<HrLoanRequest>, transaction: T) => Promise<HrLoanRequest>

  // employee side (Apply for loan)
  /** the employee with the fields the loan rules read (organization, paygrade, confirmation, gross salary) */
  findEmployeeForLoan: (employeeId: number, transaction: T) => Promise<Employee | null>
  /** active policies the organization can use: its own and the shared ones */
  listActivePoliciesOfOrganization: (organizationId: number | null, transaction: T) => Promise<HrLoanPolicy[]>
  /** loans of the employee under the policy that are still open (pending, approved or booked) */
  countOpenLoans: (employeeId: number, policyId: number, transaction: T) => Promise<number>
  createRequest: (data: Partial<HrLoanRequest>, transaction: T) => Promise<HrLoanRequest>
  listRequestsOfEmployee: (employeeId: number, paging: TLoanPaging & { status?: string }, transaction: T) => Promise<{ rows: HrLoanRequest[]; count: number }>
  /** the request with its whole policy, the offer letter template and the employee (for the letter) */
  findRequestForLetter: (id: number, transaction: T) => Promise<HrLoanRequest | null>
  /** active employees by id, in the organization (guarantors) */
  findGuarantors: (ids: number[], organizationId: number | null, transaction: T) => Promise<Employee[]>
  searchGuarantors: (search: string, organizationId: number | null, excludeId: number, transaction: T) => Promise<Employee[]>

  // booking and the repayment schedule
  createRepayments: (rows: Partial<HrLoanRepayment>[], transaction: T) => Promise<HrLoanRepayment[]>
  listRepaymentsOfLoan: (loanId: number, transaction: T) => Promise<HrLoanRepayment[]>
  findRepayment: (id: number, transaction: T) => Promise<HrLoanRepayment | null>
  updateRepayment: (row: HrLoanRepayment, data: Partial<HrLoanRepayment>, transaction: T) => Promise<HrLoanRepayment>
  listRepayments: (filters: TRepaymentFilters, transaction: T) => Promise<{ rows: HrLoanRepayment[]; count: number }>
  /** the installments of booked loans still to be deducted in the month (first day of the month) */
  listDueRepaymentsOfMonth: (month: string, transaction: T) => Promise<HrLoanRepayment[]>
  /** what is still to be deducted on the loan: the number of installments and their total */
  dueTotalsOfLoan: (loanId: number, transaction: T) => Promise<{ count: number; amount: number }>

  // reports
  /** loans that were paid out (booked and completed): count, amount, interest and what is still owed */
  portfolioTotals: (transaction: T) => Promise<TLoanPortfolio>
  /** installments: still due, paid, and the ones overdue (due before monthStart, still unpaid) */
  repaymentTotals: (monthStart: string, transaction: T) => Promise<TRepaymentTotals>
  disbursementsByMonth: (from: string, to: string, transaction: T) => Promise<TMonthlyDisbursement[]>
  collectionsByMonth: (from: string, to: string, transaction: T) => Promise<TMonthlyCollection[]>
  /** booked loans with employee and policy */
  listBookedLoans: (filters: TLoanPaging & { policy_id?: number; paged: boolean }, transaction: T) => Promise<{ rows: HrLoanRequest[]; count: number }>
  installmentStatsOfLoans: (loanIds: number[], transaction: T) => Promise<TLoanInstallmentStats[]>
  /** unpaid installments due before monthStart, of booked loans (at most 5000) */
  listOverdueInstallments: (monthStart: string, transaction: T) => Promise<HrLoanRepayment[]>

  // dashboard
  requestTotalsByStatus: (transaction: T) => Promise<TLoanStatusTotal[]>
  requestTotalsByPolicy: (transaction: T) => Promise<TLoanPolicyTotal[]>
  countAwaitingOffer: (transaction: T) => Promise<number>
}
