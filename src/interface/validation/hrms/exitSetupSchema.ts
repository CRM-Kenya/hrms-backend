import { joi } from '@/infrastructure/helpers/validator'

const id = joi.number().integer().positive()
const ids = joi.array().items(id).unique()
const optionalText = (max: number) => joi.string().trim().max(max).optional().allow('', null)
const date = joi.date().format('YYYY-MM-DD')
const paging = {
  page: joi.number().integer().min(1).optional(),
  pageSize: joi.number().integer().min(1).max(500).optional(),
  search: joi.string().max(120).optional().allow(''),
}

const recipients = joi.object({
  line_manager: joi.boolean(),
  hod: joi.boolean(),
  self: joi.boolean(),
  admin_role_ids: ids,
  employee_group_ids: ids,
  employee_ids: ids,
})

export const exitListSchema = joi.object({
  ...paging,
  id: id.optional(),
  category: joi.string().valid('general', 'other').optional(),
  status: joi.string().valid('draft', 'pending_approval', 'approved', 'sent', 'accepted', 'rejected', 'expired', 'cancelled').optional(),
  exit_mode_id: id.optional(),
  activity_type: joi.string().valid('exit_survey', 'clearance', 'return_assets', 'exit_interview').optional(),
})

const mode = { name: joi.string().trim().max(100).required(), is_active: joi.number().valid(0, 1).optional() }
export const exitModeCreateSchema = joi.object(mode)
export const exitModeEditSchema = joi.object({ id: id.required(), ...mode })
export const exitModeSelectionSchema = joi.object({ active_ids: ids.min(1).required() })

const reason = { name: joi.string().trim().max(150).required() }
const organization = joi.number().integer().positive().optional().allow(null)
export const exitReasonCreateSchema = joi.object({ ...reason, organization_id: organization })
export const exitReasonEditSchema = joi.object({ id: id.required(), ...reason })
export const exitReasonDeleteSchema = joi.object({ ids: ids.min(1).required() })
export const exitReasonBulkSchema = joi.object({ names: joi.array().items(joi.string().max(150).allow('')).min(1).max(500).required(), organization_id: organization })

const benefit = {
  category: joi.string().valid('general', 'other').required(),
  benefit_type: optionalText(50),
  title: joi.string().trim().max(120).required(),
  description: optionalText(250),
  basis: joi.string().valid('percent_basic', 'percent_gross', 'fixed_amount', 'days_of_basic').required(),
  value: joi.number().positive().max(9999999999).required(),
  combine_mode: joi.string().valid('combine', 'override').optional(),
}
export const exitBenefitCreateSchema = joi.object(benefit)
export const exitBenefitEditSchema = joi.object({ id: id.required(), ...benefit })

const activity = {
  activity_type: joi.string().valid('exit_survey', 'clearance', 'return_assets', 'exit_interview').required(),
  title: joi.string().trim().max(120).required(),
  description: optionalText(250),
  exit_mode_ids: ids.min(1).required(),
  dependency_ids: ids,
  clearance_type: optionalText(50),
  survey_id: id.optional().allow(null),
  require_proof_upload: joi.boolean(),
  assignee: recipients,
  completion_timing: joi.string().valid('last_working_day', 'days_before_last_working_day').required(),
  completion_offset_days: joi.number().integer().min(1).max(365).optional().allow(null),
  assignee_can_confirm: joi.boolean(),
  admin_can_confirm: joi.boolean(),
  confirm_admin: recipients,
  employee_comment_enabled: joi.boolean(),
  employee_comment_required: joi.boolean(),
  assignee_comment_enabled: joi.boolean(),
  assignee_comment_required: joi.boolean(),
  reminder_enabled: joi.boolean(),
  reminder: recipients,
  remind_assignee: joi.boolean(),
  reminder_days_before: joi.number().integer().min(0).max(365).optional().allow(null),
  reminder_frequency: joi.string().valid('daily', 'weekly').optional().allow(null),
  escalate: joi.boolean(),
  reminders_before_escalation: joi.number().integer().min(1).max(100).optional().allow(null),
  escalation: recipients,
}
export const exitActivityCreateSchema = joi.object(activity)
export const exitActivityEditSchema = joi.object({ id: id.required(), ...activity })

const policy = {
  /** the organization of a new record (the admin's only one when left out) */
  organization_id: joi.number().integer().positive().optional().allow(null),
  title: joi.string().trim().max(120).required(),
  description: optionalText(250),
  employee_category: joi.string().valid('confirmed', 'unconfirmed', 'both').required(),
  exit_mode_id: id.required(),
  initiators: joi
    .array()
    .items(
      joi.object({
        initiator_type: joi.string().valid('employee', 'line_manager', 'hod', 'administrator').required(),
        approval_workflow_id: id.optional().allow(null),
        bypass_approval: joi.boolean(),
        admins: recipients,
      }),
    )
    .min(1)
    .unique('initiator_type')
    .required(),
  apply_all_paygrades: joi.boolean().required(),
  paygrades: joi
    .array()
    .items(
      joi.object({
        designation_id: id.required(),
        notice_period_days: joi.number().integer().min(0).max(730).optional().allow(null),
        pay_in_lieu_of_notice: joi.boolean(),
      }),
    )
    .unique('designation_id'),
  allow_cash_leave_balance: joi.boolean(),
  attach_benefits: joi.boolean(),
  send_certificate_of_service: joi.boolean(),
  certificate_template_id: id.optional().allow(null),
  prorate_annual_allowance: joi.boolean(),
}
export const exitPolicyCreateSchema = joi.object(policy)
export const exitPolicyEditSchema = joi.object({ id: id.required(), ...policy })

export const exitSettingsSchema = joi.object({
  settings: joi.object().pattern(joi.string(), joi.boolean()).required(),
  reinstate_workflow_id: id.optional().allow(null),
})
export const exitNotificationSchema = joi.object({
  events: joi
    .array()
    .items(
      joi.object({
        event_key: joi
          .string()
          .valid('exit.application', 'exit.approval', 'exit.activity_completed', 'exit.last_pay_day', 'exit.admin_exit')
          .required(),
        recipients: recipients.required(),
      }),
    )
    .min(1)
    .required(),
})

const certificateTemplate = {
  name: joi.string().trim().max(60).required(),
  description: optionalText(100),
  content: joi.string().max(200000).required(),
  background_image: joi.string().max(500).required(),
  background_image_usage: joi.string().valid('letterhead', 'watermark').required(),
  signatory_employee_id: id.optional().allow(null),
  stakeholder_ids: ids,
  signature_image: joi.string().max(500).optional().allow(null, ''),
  requires_approval: joi.boolean(),
  approval_workflow_id: id.optional().allow(null),
  page_margin: optionalText(50),
}
export const certificateTemplateCreateSchema = joi.object({ ...certificateTemplate, organization_id: joi.number().integer().positive().optional().allow(null) })
export const certificateTemplateEditSchema = joi.object({ id: id.required(), ...certificateTemplate })
export const certificateCreateSchema = joi.object({ employee_id: id.required(), template_id: id.required() })
export const certificateActionSchema = joi.object({
  id: id.required(),
  action: joi.string().valid('approve', 'decline', 'cancel', 'send').required(),
})

export const exitChangeModeSchema = joi.object({ id: id.required(), exit_mode_id: id.required(), reason: optionalText(2000) })
export const exitReinstateSchema = joi.object({
  id: id.required(),
  remark: joi.string().trim().max(2000).required(),
  contract: joi.string().valid('maintained', 'new').required(),
})
export const exitUploadSchema = joi.object({
  rows: joi
    .array()
    .items(
      joi.object({
        employee_code: joi.string().trim().max(50).required(),
        exit_mode: joi.string().trim().max(255).required(),
        last_working_day: date.raw().required(),
      }),
    )
    .min(1)
    .max(500)
    .required(),
})
