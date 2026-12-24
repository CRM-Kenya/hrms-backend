import { joi } from '@/infrastructure/helpers/validator'

const id = joi.number().integer().positive()

/** POST /hrms/employee-contracts/requests */
export const contractRequestCreateSchema = joi.object({
  employee_id: id.required(),
  request_type: joi.string().valid('update', 'extension').required(),
  proposed_end_date: joi.date().format('YYYY-MM-DD').allow(null).optional(),
  proposed_supervisor_id: id.allow(null).optional(),
  details: joi.string().max(5000).optional().allow('', null),
})

/** POST /hrms/employee-contracts/requests/:id/decision */
export const contractRequestDecisionSchema = joi.object({
  id: joi.number().required(),
  decision: joi.string().valid('approve', 'decline').required(),
  comment: joi.string().max(2000).optional().allow('', null),
})

/** PUT /hrms/employee-contracts/requests/settings */
export const contractRequestSettingsSchema = joi.object({
  approval_workflow_id: id.allow(null).optional(),
})
