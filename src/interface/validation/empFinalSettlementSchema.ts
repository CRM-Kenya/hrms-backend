import { mysqlDateFormat } from '@/infrastructure/configs/constants/commonConstant'
import { joi } from '@/infrastructure/helpers/validator'

const intUnsignedSchema = joi.number().integer().min(0)
const str255 = joi.string().max(255).allow('', null)

const payrollSettlementFields = {
  effective_month: str255.optional(),
  emp_code: str255.optional(),
  designation_id: intUnsignedSchema.allow(null),
  department_id: intUnsignedSchema.allow(null),
  sponsor_id: intUnsignedSchema.allow(null),
  basic: str255.optional(),
  hra: str255.optional(),
  car_allowance: str255.optional(),
  cross_selling_allowance: str255.optional(),
  total_salary: str255.optional(),
  gross_salary: str255.optional(),
  other_deduction: str255.optional(),
  bank_charge: str255.optional(),
  nita: str255.optional(),
  advance: str255.optional(),
  loans: str255.optional(),
  other_allowance: str255.optional(),
  bonus: str255.optional(),
  emp_nssf: str255.optional(),
  nssf_tire_one: str255.optional(),
  nssf_tire_two: str255.optional(),
  emp_paye: str255.optional(),
  emp_housig: str255.optional(),
  emp_shif: str255.optional(),
  pension: str255.optional(),
  emp_pension: str255.optional(),
  org_pension: str255.optional(),
  emp_total_deduction: str255.optional(),
  org_nssf: str255.optional(),
  org_housing: str255.optional(),
  relief_housing: str255.optional(),
  relief_shif: str255.optional(),
  relief_nssf: str255.optional(),
  tax_relief: str255.optional(),
  gross_taxable: str255.optional(),
  exchange_rate: str255.optional(),
  currency_id: intUnsignedSchema.allow(null),
  paye_charged:str255.optional(), 
  staff_welfare: str255.optional(),
}

export const empFinalSettlementCreateSchema = joi.object({
  id: joi.number(),
  employee_id: intUnsignedSchema.required(),
  separation_master_id: joi.number().optional().allow(null),
  ...payrollSettlementFields,

  date_of_joining: joi.date().format(mysqlDateFormat).required(),
  last_working_day: joi.date().format(mysqlDateFormat).required(),
  payroll_from: joi.date().format(mysqlDateFormat).required(),
  payroll_to: joi.date().format(mysqlDateFormat).required(),

  total_working_days: joi.string().max(50).optional(),
  total_allowance: joi.string().max(50).optional(),
  indemnity_pay: joi.string().max(50).optional(),
  total_leave_balance: joi.string().max(50).optional(),
  total_leave_pay: joi.string().max(50).optional(),
  final_settlement_amount: joi.string().max(50).optional(),
  recruitment_expenses: joi.string().max(50).optional(),
  net_salary: str255.optional(),

  is_active: joi.number().valid(0, 1).default(1),
  remarks: joi.string().allow(null),
  created_by: intUnsignedSchema.allow(null),
  reviewed_by: intUnsignedSchema.allow(null),
  rejected_by: intUnsignedSchema.allow(null),
  approved_by: intUnsignedSchema.allow(null),
  updated_by: intUnsignedSchema.allow(null),

  // Nested children
  allowances: joi.array().items(
    joi.object({
      allowance_id: intUnsignedSchema.required(),
      amount: joi.number().precision(2).required(),
    }),
  ),
  recruitmentExpenses: joi.array().items(
    joi.object({
      description: joi.string().max(250).required(),
      amount: joi.number().precision(2).required(),
    }),
  ),
})

export const empFinalSettlementEditSchema = joi.object({
  id: joi.number(),
  employee_id: intUnsignedSchema.optional(),
  ...payrollSettlementFields,

  date_of_joining: joi.date().format(mysqlDateFormat).optional(),
  last_working_day: joi.date().format(mysqlDateFormat).optional(),
  payroll_from: joi.date().format(mysqlDateFormat).optional(),
  payroll_to: joi.date().format(mysqlDateFormat).optional(),

  total_working_days: joi.string().max(50).optional(),
  total_allowance: joi.string().max(50).optional(),
  indemnity_pay: joi.string().max(50).optional(),
  total_leave_balance: joi.string().max(50).optional(),
  total_leave_pay: joi.string().max(50).optional(),
  final_settlement_amount: joi.string().max(50).optional(),
  recruitment_expenses: joi.string().max(50).optional(),
  net_salary: str255.optional(),

  is_active: joi.number().valid(0, 1).default(1),
  remarks: joi.string().allow(null),

  created_by: intUnsignedSchema.allow(null),
  reviewed_by: intUnsignedSchema.allow(null),
  rejected_by: intUnsignedSchema.allow(null),
  approved_by: intUnsignedSchema.allow(null),
  updated_by: intUnsignedSchema.allow(null),
  is_final_approver: joi.number().valid(0, 1).default(1),
  final_approved_by: intUnsignedSchema.allow(null),
  // Nested children
  allowances: joi
    .array()
    .items(
      joi.object({
        allowance_id: intUnsignedSchema.optional(),
        amount: joi.number().precision(2).optional(),
      }),
    )
    .optional(),
  recruitmentExpenses: joi
    .array()
    .items(
      joi.object({
        description: joi.string().max(250).optional(),
        amount: joi.number().precision(2).optional(),
      }),
    )
    .optional(),
})

export const empFinalSettlementCalculationSchema = joi.object({
  employee_id: intUnsignedSchema.required(),
  resignation_date: joi.date().format(mysqlDateFormat).required(),
  notice_period_days: joi.number().integer().min(0).required(),
  expected_last_working_day: joi.date().format(mysqlDateFormat).required(),
  actual_last_working_day: joi.date().format(mysqlDateFormat).required(),
  leave_accrual: joi.number().precision(2).min(0).required(),
  leave_days_utilised: joi.number().precision(2).required(),
  working_days_month: joi.number().precision(2).min(0).required(),
})
