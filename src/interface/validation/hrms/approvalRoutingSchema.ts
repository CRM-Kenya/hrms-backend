import { joi } from '@/infrastructure/helpers/validator'

const optionalId = joi.number().integer().positive().allow(null)
const optionalDays = joi.number().min(0).max(1000).allow(null)

const ruleFields = {
  id: joi.number(),
  module_code: joi.string().trim().max(100).required(),
  name: joi.string().trim().min(1).max(120).required(),
  priority: joi.number().integer().min(1).max(100000),
  workflow_id: joi.number().integer().positive().required(),
  policy_id: optionalId,
  min_days: optionalDays,
  max_days: optionalDays,
  department_id: optionalId,
  designation_id: optionalId,
  paygrade_id: optionalId,
  job_role_id: optionalId,
  is_active: joi.boolean(),
}

export const routingRuleSchema = joi.object(ruleFields)

export const routingRuleListSchema = joi.object({ module_code: joi.string().trim().max(100) })

export const routingRuleTestSchema = joi.object({
  module_code: joi.string().trim().max(100).required(),
  employee_id: joi.number().integer().positive().required(),
  policy_id: optionalId,
  days: optionalDays,
})
