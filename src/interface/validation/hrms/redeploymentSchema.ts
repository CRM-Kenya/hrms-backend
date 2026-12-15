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
