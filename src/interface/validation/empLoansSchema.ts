import { joi } from '@/infrastructure/helpers/validator'

const deductionsSchema = joi.object({
  loans_type: joi.string(),
    amount: joi.string(),
    remarks: joi.string(),
    effective_month:joi.string(),
    effective_date:joi.string(),
    is_active: joi.number(),
    remaining_amt: joi.string(),
    remaining_installment: joi.string(),
    requested_amount: joi.string(),
    employee_id:  joi.number().required(),
})

const wardrobeLoanSchema = joi.object({
  wardrobe_loan_id: joi.number(),
    amount: joi.string(),
    remaining_amt: joi.string(),
    effective_month:joi.string(),
    effective_date:joi.string(),
    is_active: joi.number(),
    remaining_installment: joi.string(),
    employee_id:  joi.number().required(),
})

export const empLoansSchema = joi.object({
  id: joi.number(),
  deductions: joi.array().optional().items(deductionsSchema),
  wardrobe_loan: joi.array().optional().items(wardrobeLoanSchema),
})

export const empLoansEditSchema = joi.object({
  id: joi.number(),
  employee_id: joi.number(),
  loans_type: joi.string(),
  amount: joi.string(),
  remarks: joi.string(),
  effective_month: joi.string(),
  effective_date: joi.string(),
  is_active: joi.number(),
  remaining_amt: joi.string(),
  remaining_installment: joi.string(),
})
