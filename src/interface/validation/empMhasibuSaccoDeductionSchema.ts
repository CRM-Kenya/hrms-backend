import { joi } from '@/infrastructure/helpers/validator'

export const empMhasibuSaccoDeductionSchema = joi.object({
  id: joi.number(),
  employee_ids: joi.array().items(joi.number()).min(1).required(),
  amount: joi.string().required(),
  remarks: joi.string(),
  effective_month: joi.string(),
  effective_date: joi.string(),
  is_active: joi.number(),
})

export const empMhasibuSaccoDeductionEditSchema = joi.object({
  id: joi.number(),
  employee_id: joi.number(),
  amount: joi.string(),
  remarks: joi.string(),
  effective_month: joi.string(),
  effective_date: joi.string(),
  is_active: joi.number(),
})
