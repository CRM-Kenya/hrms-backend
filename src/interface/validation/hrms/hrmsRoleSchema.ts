import { joi } from '@/infrastructure/helpers/validator'

export const hrmsRoleCreateSchema = joi.object({
  name: joi.string().trim().max(255).required(),
  description: joi.string().optional().allow('', null),
  is_active: joi.number().valid(0, 1).optional(),
})

export const hrmsRoleEditSchema = joi.object({
  id: joi.number().required(),
  name: joi.string().trim().max(255).optional(),
  description: joi.string().optional().allow('', null),
  is_active: joi.number().valid(0, 1).optional(),
})
