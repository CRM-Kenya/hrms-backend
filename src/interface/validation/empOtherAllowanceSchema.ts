import { joi } from '@/infrastructure/helpers/validator'

const allowanceSchema = joi.object({
  allowance_type: joi.string(),
  amount: joi.string(),
  remarks: joi.string(),
  effective_month: joi.string(),
  effective_date: joi.string(),
  is_active: joi.number(),
})

export const empOtherAllowanceSchema = joi.object({
  id: joi.number(),
  employee_id:  joi.number().required(),
  deductions: joi.array().items(allowanceSchema),
})

export const empOtherAllowanceEditSchema = joi.object({
  id: joi.number(),
  employee_id: joi.number(),
  allowance_type: joi.string(),
  amount: joi.string(),
  remarks: joi.string(),
  effective_month: joi.string(),
  effective_date: joi.string(),
  is_active: joi.number(),
})
