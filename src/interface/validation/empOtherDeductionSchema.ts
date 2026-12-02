import { joi } from '@/infrastructure/helpers/validator'

const deductionsSchema = joi.object({
  deductions_type: joi.string(),
  amount: joi.string(),
  remarks: joi.string(),
  effective_month: joi.string(),
  effective_date: joi.string(),
  is_active: joi.number(),
})

export const empOtherDeductionSchema = joi.object({
  id: joi.number(),
  employee_id:  joi.number().required(),
  deductions: joi.array().items(deductionsSchema),
})

export const empOtherDeductionEditSchema = joi.object({
  id: joi.number(),
  employee_id: joi.number(),
  deductions_type: joi.string(),
  amount: joi.string(),
  remarks: joi.string(),
  effective_month: joi.string(),
  effective_date: joi.string(),
  is_active: joi.number(),
})
