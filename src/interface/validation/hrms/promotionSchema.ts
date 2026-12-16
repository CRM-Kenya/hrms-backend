import { joi } from '@/infrastructure/helpers/validator'

const id = joi.number().integer().positive()

/** PUT /hrms/promotions/settings */
export const promotionSettingsSchema = joi.object({ approval_workflow_id: id.allow(null).required() })

/** POST /hrms/promotions */
export const promotionCreateSchema = joi.object({
  employee_id: id.required(),
  new_designation_id: id.allow(null),
  new_annual_gross: joi.number().min(0).allow(null),
  effective_date: joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).required(),
  notify_employee: joi.boolean(),
  letter_template_id: id.allow(null),
})

/** POST /hrms/promotions/:id/decision */
export const promotionDecisionSchema = joi.object({ decision: joi.string().valid('approve', 'decline').required(), comment: joi.string().max(500).allow('', null) })
