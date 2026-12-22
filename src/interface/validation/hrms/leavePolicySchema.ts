import { joi } from '@/infrastructure/helpers/validator'

const flag = joi.number().valid(0, 1).optional()
const optionalId = joi.number().integer().positive().optional().allow(null)
const optionalDays = joi.number().min(0).max(366).optional().allow(null)

const recipient = joi.object({
  target_type: joi.string().valid('line_manager', 'hod', 'self', 'employee', 'department', 'designation', 'job_role').required(),
  target_id: optionalId,
})

const notification = joi.object({
  event_key: joi.string().valid('leave.resumption', 'leave.commencement').required(),
  is_enabled: flag,
  notify_via_email: flag,
  notify_in_app: flag,
  days_offset: joi.number().integer().min(0).max(365).optional().allow(null),
  offset_direction: joi.string().valid('before', 'on', 'after').optional().allow(null),
  send_time: joi.string().pattern(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/).optional().allow(null, ''),
  recipients: joi.array().items(recipient).min(1).required(),
})

const paygrade = joi.object({
  designation_id: joi.number().integer().positive().required(),
  duration_days: optionalDays,
  notice_period_days: joi.number().integer().min(0).max(365).optional().allow(null),
  rollover_days: optionalDays,
  rollover_expiry_date: joi.date().format('YYYY-MM-DD').optional().allow(null, ''),
  handover_note_required: flag,
})

const policyFields = {
  /** the organization of a new record (the admin's only one when left out) */
  organization_id: joi.number().integer().positive().optional().allow(null),
  title: joi.string().trim().max(50).required(),
  description: joi.string().trim().max(250).required(),
  leave_type_id: optionalId,
  employee_category: joi.string().valid('confirmed', 'unconfirmed', 'both').optional(),
  approval_workflow_id: optionalId,
  is_visible_to_all: flag,
  require_proof: flag,
  is_splittable: flag,
  is_accrued: flag,
  is_prorated: flag,
  apply_all_paygrades: flag,
  is_active: flag,
  payment_method_enabled: flag,
  payment_integration: joi.string().valid('direct_payroll', 'time_tracking').optional().allow(null),
  pay_type: joi.string().max(30).optional().allow(null, ''),
  dependent_policy_id: optionalId,
  has_los_eligibility: flag,
  los_operator: joi.string().valid('equal_and_above', 'below').optional().allow(null),
  los_months: joi.number().integer().min(0).max(1200).optional().allow(null),
  allow_span_two_years: flag,
  prorate_basis: joi.string().valid('employment_date', 'contract_start_date', 'confirmation_date').optional().allow(null),
  allow_apply_beyond_accrued: flag,
  allow_apply_in_hours: flag,
  accrual_frequency: joi.string().valid('daily', 'monthly', 'annual').optional().allow(null),
  limit_applications: flag,
  limit_period: joi.string().valid('monthly', 'yearly').optional().allow(null),
  limit_count: joi.number().integer().min(1).max(366).optional().allow(null),
  eligible_gender: joi.string().valid('both', 'male', 'female').optional(),
  restrict_portal_access: flag,
  allow_backdate: flag,
  require_reason: flag,
  disable_relief_officer: flag,
  relief_officer_scope: joi.string().valid('organization', 'subsidiary', 'department').optional(),
  relief_officer_approval: joi.string().valid('employee', 'line_manager', 'none').optional(),
  weekends_count: flag,
  public_holidays_count: flag,
  supervisor_can_add_days: flag,
  has_allowance: flag,
  default_duration_days: optionalDays,
  notifications: joi.array().items(notification).max(20).optional(),
  paygrades: joi.array().items(paygrade).optional(),
}

export const leavePolicyCreateSchema = joi.object(policyFields)

export const leavePolicyEditSchema = joi.object({
  id: joi.number().required(),
  ...policyFields,
})

export const leavePolicyStatusSchema = joi.object({
  id: joi.number().required(),
  is_active: joi.number().valid(0, 1).required(),
})
