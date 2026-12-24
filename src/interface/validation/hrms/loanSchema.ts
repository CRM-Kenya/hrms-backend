import { joi } from '@/infrastructure/helpers/validator'

export const loanPolicySchema = joi.object({
  id: joi.number().optional(),
  name: joi.string().trim().required(),
  description: joi.string().allow('', null).optional(),
  organization_id: joi.number().allow(null).optional(),
  amount_type: joi.string().valid('fixed', 'percent_of_salary', 'salary_multiple').optional(),
  amount: joi.number().min(0).required(),
  interest_type: joi.string().valid('none', 'flat', 'reducing').optional(),
  interest_value: joi.number().min(0).optional(),
  duration_type: joi.string().valid('none', 'fixed', 'maximum').optional(),
  duration_months: joi.number().integer().min(1).allow(null).optional(),
  guarantor_count: joi.number().integer().min(0).max(5).optional(),
  repayment_mode: joi.string().valid('none', 'monthly_net', 'monthly_gross').optional(),
  repayment_medium: joi.string().valid('payroll', 'off_payroll').optional(),
  eligibility: joi.string().valid('confirmed', 'unconfirmed', 'all').optional(),
  ledger_code: joi.string().allow('', null).optional(),
  cut_off_day: joi.number().integer().min(1).max(31).allow(null).optional(),
  payroll_batch: joi.number().integer().min(1).allow(null).optional(),
  can_liquidate: joi.number().valid(0, 1).optional(),
  allow_concurrent: joi.number().valid(0, 1).optional(),
  apply_all_designations: joi.number().valid(0, 1).optional(),
  designation_ids: joi.array().items(joi.number()).optional(),
  require_offer_letter: joi.number().valid(0, 1).optional(),
  offer_template_id: joi.number().allow(null).optional(),
  request_workflow_id: joi.number().allow(null).optional(),
  booking_workflow_id: joi.number().allow(null).optional(),
  is_active: joi.number().valid(0, 1).optional(),
})

export const loanTemplateSchema = joi.object({
  id: joi.number().optional(),
  name: joi.string().trim().required(),
  organization_id: joi.number().allow(null).optional(),
  content: joi.string().allow('', null).optional(),
  file_path: joi.string().allow('', null).optional(),
  is_active: joi.number().valid(0, 1).optional(),
})

export const loanOffersSendSchema = joi.object({
  ids: joi.array().items(joi.number()).min(1).required(),
})

export const loanDecisionSchema = joi.object({
  id: joi.number().optional(),
  decision: joi.string().valid('approve', 'decline').required(),
  comment: joi.string().allow('', null).optional(),
})

export const myLoanApplySchema = joi.object({
  policy_id: joi.number().integer().required(),
  amount: joi.number().positive().required(),
  duration_months: joi.number().integer().min(1).optional(),
  reason: joi.string().allow('', null).optional(),
  guarantor_ids: joi.array().items(joi.number().integer()).optional(),
})

export const myLoanOfferResponseSchema = joi.object({
  id: joi.number().optional(),
  response: joi.string().valid('accept', 'decline').required(),
})

export const loanBookSchema = joi.object({
  id: joi.number().optional(),
  payment_date: joi.string().isoDate().required(),
})

export const loanRepaymentPaidSchema = joi.object({
  id: joi.number().optional(),
  paid_on: joi.string().isoDate().allow('', null).optional(),
  payroll_ref: joi.string().max(50).allow('', null).optional(),
})

export const loanDeductMonthSchema = joi.object({
  month: joi.string().pattern(/^\d{4}-\d{2}$/).required(),
  payroll_ref: joi.string().max(50).allow('', null).optional(),
})

export const loanLiquidateSchema = joi.object({
  id: joi.number().optional(),
  month: joi.string().pattern(/^\d{4}-(0[1-9]|1[0-2])$/).allow('', null).optional(),
})
