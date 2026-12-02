import { joi } from '@/infrastructure/helpers/validator'

const deductionsSchema = joi.object({
 employee_id: joi.number().integer().positive().required(),
  employee_code: joi.string().required(),
  total_hrs: joi.string().required(),
  total_working_hrs: joi.string().required(),
  total_approved_hrs: joi.string(),
  total_eligible_hrs: joi.string(),
  effective_month: joi.string(),
  is_active: joi.number().integer().valid(0, 1).default(1),
  remarks: joi.string().allow(null),
  is_full_approved:  joi.number().integer().valid(0, 1).default(0),
})

export const empPayRollTimeSheetSchema = joi.object({
  id: joi.number(),
  deductions: joi.array().items(deductionsSchema),
})
