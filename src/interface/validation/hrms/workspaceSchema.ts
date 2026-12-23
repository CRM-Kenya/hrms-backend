import joi from 'joi'

export const workspaceTeamSchema = joi.object({
  scope: joi.string().valid('supervisor', 'hod').required(),
  department_id: joi.number().integer().min(1).optional(),
  days: joi.number().integer().min(1).max(90).optional(),
})
