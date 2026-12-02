import { joi } from '@/infrastructure/helpers/validator'

const deductionsSchema = joi.object({
  advance_type: joi.string(),
    amount: joi.string(),
    remarks: joi.string(),
    effective_month:joi.string(),
    effective_date:joi.string(),
    is_active: joi.number(),
})

export const empAdvanceSchema = joi.object({
  id: joi.number(),
  employee_id:  joi.number().required(),
  deductions: joi.array().items(deductionsSchema),
})

export const empAdvanceEditSchema = joi.object({
  id: joi.number(),
  employee_id: joi.number(),
  advance_type: joi.string(),
  amount: joi.string(),
  remarks: joi.string(),
  effective_month: joi.string(),
  effective_date: joi.string(),
  is_active: joi.number(),
})
