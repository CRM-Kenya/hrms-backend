import { joi } from '@/infrastructure/helpers/validator'

const date = joi.date().format('YYYY-MM-DD')

export const exitRequestCreateSchema = joi.object({
  employee_id: joi.number().integer().positive().required(),
  exit_mode_id: joi.number().integer().positive().required(),
  last_working_day: date.required(),
  request_date: date.optional(),
  notice_period_days: joi.number().integer().min(0).max(730).optional().allow(null),
  reason_ids: joi.array().items(joi.number().integer().positive()).optional(),
  custom_reason: joi.string().trim().max(255).optional().allow('', null),
  exit_comment: joi.string().max(5000).optional().allow('', null),
  resignation_letter_text: joi.string().max(65000).optional().allow('', null),
  process_exit: joi.boolean().optional(),
})

export const exitRequestDecisionSchema = joi.object({
  id: joi.number().required(),
  decision: joi.string().valid('approve', 'decline').required(),
  comment: joi.string().max(2000).optional().allow('', null),
})

export const exitRequestLastWorkingDaySchema = joi.object({
  id: joi.number().required(),
  last_working_day: date.required(),
  reason: joi.string().max(2000).optional().allow('', null),
})

export const exitEmployeeSchema = joi.object({
  id: joi.number().required(),
  last_working_day: date.optional().allow(null),
})

export const myExitCreateSchema = joi.object({
  exit_mode_id: joi.number().integer().positive().required(),
  last_working_day: date.required(),
  reason_ids: joi.array().items(joi.number().integer().positive()).optional(),
  custom_reason: joi.string().trim().max(255).optional().allow('', null),
  comment: joi.string().max(5000).optional().allow('', null),
  residential_address: joi.string().trim().max(1000).required(),
  phone_number: joi.string().trim().max(20).required(),
  personal_email: joi.string().trim().email().max(150).required(),
  letter_text: joi.string().max(65000).optional().allow('', null),
  letter_path: joi.string().max(1000).optional().allow('', null),
  letter_name: joi.string().max(255).optional().allow('', null),
})

export const myExitTaskSchema = joi.object({
  id: joi.number().required(),
  status: joi.string().valid('in_progress', 'completed').required(),
  comment: joi.string().max(2000).optional().allow('', null),
})

/** PUT /hrms/exit/ongoing/:id: HR moves a clearance task to somebody else or waives it */
export const exitOngoingUpdateSchema = joi.object({
  id: joi.number().required(),
  assignee_id: joi.number().integer().positive().optional(),
  status: joi.string().valid('waived').optional(),
  comment: joi.string().max(2000).optional().allow('', null),
})
