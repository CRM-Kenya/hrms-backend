import { joi } from '@/infrastructure/helpers/validator'

const flag = joi.number().valid(0, 1).optional()
const id = joi.number().integer().positive()
const amount = joi.number().min(0).precision(2).allow(null)
const POLICY_TYPES = ['expense', 'overtime', 'service']
const REQUEST_STATUSES = [
  'pending',
  'approved',
  'declined',
  'cancelled',
  'recalled',
  'paid',
]
const FIELD_TYPES = [
  'dropdown',
  'radio',
  'checkbox',
  'input',
  'number',
  'textarea',
  'file',
  'date',
  'time',
  'country',
  'multiple_option',
]
const CHOICE_FIELDS = ['dropdown', 'radio', 'checkbox', 'multiple_option']
const date = joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/)

const listParams = {
  page: joi.number().integer().min(1).optional(),
  pageSize: joi.number().integer().min(1).max(5000).optional(),
  search: joi.string().allow('').optional(),
}

const paygrade = joi.object({
  designation_id: id.required(),
  amount: amount.optional(),
  min_amount: amount.optional(),
  max_amount: amount.optional(),
})

const customField = joi.object({
  label: joi.string().trim().max(150).required(),
  field_type: joi
    .string()
    .valid(...FIELD_TYPES)
    .required(),
  options: joi.when('field_type', {
    is: joi.valid(...CHOICE_FIELDS),
    then: joi.array().items(joi.string().trim().max(150)).min(1).required(),
    otherwise: joi.array().items(joi.string()).optional().allow(null),
  }),
  is_required: flag,
})

const policyFields = {
  policy_type: joi
    .string()
    .valid(...POLICY_TYPES)
    .required(),
  /** the organization of a new record (the admin's only one when left out) */
  organization_id: joi.number().integer().positive().optional().allow(null),
  title: joi.string().trim().max(120).required(),
  description: joi.string().trim().max(500).allow('', null).optional(),
  employee_category: joi
    .string()
    .valid('confirmed', 'unconfirmed', 'both')
    .required(),
  approval_workflow_id: id.required(),
  is_visible_to_all: flag,
  require_proof: flag,
  is_splittable: flag,
  is_accrued: flag,
  is_prorated: flag,
  is_active: flag,
  apply_all_paygrades: flag,
  apply_all_departments: flag,
  paygrades: joi.array().items(paygrade).unique('designation_id').optional(),
  department_ids: joi.array().items(id).unique().optional(),
  currency_ids: joi.array().items(id).unique().optional(),
  metadata: joi
    .array()
    .items(
      joi.object({
        meta_key: joi.string().trim().max(100).required(),
        meta_value: joi.string().max(500).allow('', null).optional(),
      }),
    )
    .max(50)
    .optional(),
  expense: joi
    .object({
      interval_type: joi
        .string()
        .valid(
          'no_interval',
          'monthly',
          'quarterly',
          'biannual',
          'annual',
          'one_off',
        )
        .optional(),
      show_balance_to_employee: flag,
      rollover_unclaimed: flag,
      enable_multicurrency: flag,
      enable_confirm_receipt: flag,
      auto_payment_method: joi
        .string()
        .valid('none', 'payroll', 'off_payroll')
        .optional(),
      reconciliation_block: flag,
      amount_type: joi.string().valid('fixed', 'range').optional(),
    })
    .allow(null)
    .optional(),
  service: joi
    .object({
      allow_attach_employees: flag,
      require_signed_copy: flag,
      content: joi.string().allow('', null).optional(),
      sla_response_hours: joi
        .number()
        .integer()
        .min(0)
        .max(32000)
        .allow(null)
        .optional(),
      sla_completion_hours: joi
        .number()
        .integer()
        .min(0)
        .max(32000)
        .allow(null)
        .optional(),
    })
    .allow(null)
    .optional(),
  custom_fields: joi.array().items(customField).max(50).optional(),
}

export const requisitionPolicyCreateSchema = joi.object(policyFields)

export const requisitionPolicyEditSchema = joi.object({
  id: id.required(),
  ...policyFields,
})

export const requisitionPolicyListSchema = joi.object({
  policy_type: joi
    .string()
    .valid(...POLICY_TYPES)
    .required(),
  is_active: flag,
  ...listParams,
})

export const requisitionIdSchema = joi.object({ id: id.required() })

export const requisitionDashboardSchema = joi.object({
  from: date.optional(),
  to: date.optional(),
})

export const requisitionRequestListSchema = joi.object({
  request_type: joi
    .string()
    .valid(...POLICY_TYPES)
    .optional(),
  status: joi
    .string()
    .valid(...REQUEST_STATUSES)
    .optional(),
  recall_status: joi
    .string()
    .valid('none', 'requested', 'approved', 'declined')
    .optional(),
  policy_id: id.optional(),
  from: date.optional(),
  to: date.optional(),
  ...listParams,
})

export const requisitionDecisionSchema = joi.object({
  id: id.required(),
  decision: joi.string().valid('approve', 'decline').required(),
  comment: joi.string().trim().max(2000).allow('', null).optional(),
})

export const requisitionCommentSchema = joi.object({
  id: id.required(),
  comment: joi.string().trim().max(5000).required(),
})

export const requisitionPaymentSchema = joi.object({
  id: id.required(),
  amount: joi.number().positive().precision(2).required(),
  currency_id: id.required(),
  exchange_rate: joi.number().positive().allow(null).optional(),
  payment_method: joi.string().valid('payroll', 'off_payroll').required(),
  payment_reference: joi.string().trim().max(100).allow('', null).optional(),
  effective_month: joi
    .string()
    .pattern(/^\d{4}-\d{2}$/)
    .allow('', null)
    .optional(),
  paid_at: date.optional(),
})

export const requisitionTransactionListSchema = joi.object({
  payment_method: joi.string().valid('payroll', 'off_payroll').optional(),
  from: date.optional(),
  to: date.optional(),
  ...listParams,
})

export const myRequisitionPoliciesSchema = joi.object({
  policy_type: joi
    .string()
    .valid(...POLICY_TYPES)
    .required(),
})

export const myRequisitionListSchema = joi.object({
  request_type: joi
    .string()
    .valid(...POLICY_TYPES)
    .optional(),
  status: joi
    .string()
    .valid(...REQUEST_STATUSES)
    .optional(),
  ...listParams,
})

/** multipart: form_values / employee_ids arrive as JSON strings */
export const myRequisitionCreateSchema = joi.object({
  policy_id: id.required(),
  amount: joi.number().positive().precision(2).allow('', null).optional(),
  currency_id: id.allow('', null).optional(),
  description: joi.string().trim().max(5000).allow('', null).optional(),
  request_date: date.allow('', null).optional(),
  overtime_hours: joi.number().positive().max(744).allow('', null).optional(),
  form_values: joi.string().max(65000).allow('', null).optional(),
  employee_ids: joi.string().max(5000).allow('', null).optional(),
})

export const myRequisitionRecallSchema = joi.object({
  id: id.required(),
  reason: joi.string().trim().max(2000).required(),
})
