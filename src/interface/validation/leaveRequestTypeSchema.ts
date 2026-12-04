import { joi } from '@/infrastructure/helpers/validator'

export const leaveRequestTypeSchema = joi.object({
  id: joi.number(),
  name: joi.string().required(),
  is_active: joi.number().required(),
  approver: joi.array().items(joi.object().unknown(true)),
})
