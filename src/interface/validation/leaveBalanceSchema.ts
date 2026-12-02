import { joi } from '@/infrastructure/helpers/validator'
import { mysqlDateFormat } from '@/infrastructure/configs/constants/commonConstant'

/**
 * Validation schema for employee ID parameter
 */
export const leaveBalanceParamsSchema = joi.object({
  id: joi.number().integer().positive().required().messages({
    'number.base': 'Employee ID must be a number',
    'number.integer': 'Employee ID must be an integer',
    'number.positive': 'Employee ID must be positive',
    'any.required': 'Employee ID is required'
  })
})

/**
 * Validation schema for update leave balance request
 */
export const updateLeaveBalanceSchema = joi.object({
  new_balance: joi.number().min(0).precision(2).required().messages({
    'number.base': 'New balance must be a number',
    'number.min': 'New balance cannot be negative',
    'any.required': 'New balance is required'
  })
})

/**
 * Validation schema for final settlement calculation (includes params + query)
 */
export const finalSettlementSchema = joi.object({
  id: joi.number().integer().positive().required(),
  last_working_day: joi.date().format(mysqlDateFormat).required().messages({
    'date.base': 'Last working day must be a valid date',
    'date.format': 'Last working day must be in YYYY-MM-DD format',
    'any.required': 'Last working day is required'
  })
})

/* ------------------------------ B107 HRMS leave plans ------------------------------ */

export const leavePlanBlockSchema = joi.object({
  policy_id: joi.number().integer().positive().required(),
  plan_year: joi.number().integer().min(2000).max(2100).optional().allow(null),
  from_date: joi.date().format('YYYY-MM-DD').required(),
  to_date: joi.date().format('YYYY-MM-DD').required(),
  remarks: joi.string().trim().max(1000).optional().allow(null, ''),
})

export const leavePlanSubmitSchema = joi.object({
  policy_id: joi.number().integer().positive().required(),
  plan_year: joi.number().integer().min(2000).max(2100).required(),
})
