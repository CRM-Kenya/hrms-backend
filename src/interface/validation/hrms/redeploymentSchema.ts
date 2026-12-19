import { joi } from '@/infrastructure/helpers/validator'

const workflowId = joi.number().integer().positive().allow(null)

/** PUT /hrms/hris/redeployment/settings */
export const redeploymentSettingsSchema = joi.object({
  intra_enabled: joi.boolean().required(),
  intra_approval_workflow_id: workflowId,
  inter_enabled: joi.boolean().required(),
  inter_approval_workflow_id: workflowId,
  salary_edit_allowed: joi.boolean().required(),
})

const id = joi.number().integer().positive()

/** POST /hrms/hris/redeployment/my */
export const myRedeploymentCreateSchema = joi.object({
  scope: joi.string().valid('intra', 'inter').required(),
  department_id: id.required(),
  job_role_id: id.required(),
  region: joi.string().trim().max(100).required(),
  office_id: id.required(),
  organization_id: id.allow(null).optional(),
  supervisor_id: id.allow(null).optional(),
  reason_id: id.required(),
  reason_description: joi.string().trim().max(2000).optional().allow('', null),
  proposed_start_date: joi.date().format('YYYY-MM-DD').required(),
})

/** POST /hrms/hris/redeployment/requests/:id/decision */
export const redeploymentDecisionSchema = joi.object({
  id: joi.number().required(),
  decision: joi.string().valid('approve', 'decline').required(),
  comment: joi.string().max(2000).optional().allow('', null),
})
