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
