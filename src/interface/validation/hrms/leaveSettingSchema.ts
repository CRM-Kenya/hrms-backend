import { joi } from '@/infrastructure/helpers/validator'
import { LEAVE_SETTING_DEFINITIONS } from '@/application/useCase/hrms/leaveSettingUseCase'

export const leaveSettingSaveSchema = joi.object({
  settings: joi
    .array()
    .items(
      joi.object({
        setting_key: joi
          .string()
          .valid(...Object.keys(LEAVE_SETTING_DEFINITIONS))
          .required(),
        setting_value: joi.string().max(2000).optional().allow(null, ''),
        approval_workflow_id: joi.number().integer().positive().optional().allow(null),
      }),
    )
    .min(1)
    .required(),
})
