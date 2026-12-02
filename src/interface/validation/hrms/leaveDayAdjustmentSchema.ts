import { joi } from '@/infrastructure/helpers/validator'
import { TLeaveAdjustmentType } from '@/application/port/mysql/hrms/mySqlLeaveDayAdjustmentRepoPort'

const ids = joi.array().items(joi.number().integer().positive())
const flag = joi.number().valid(0, 1).optional()
const isoDate = joi.date().format('YYYY-MM-DD')

const adjustmentFields = (type: TLeaveAdjustmentType) => ({
  target_mode: joi.string().valid('all', 'department', 'employee').optional(),
  department_ids: joi.when('target_mode', { is: 'department', then: ids.min(1).required(), otherwise: ids.optional() }),
  employee_ids: joi.when('target_mode', { is: 'employee', then: ids.min(1).required(), otherwise: ids.optional() }),
  policy_ids: ids.min(1).required(),
  remarks: joi.string().trim().max(1000).required(),
  year: joi.number().integer().min(2000).max(2100).optional().allow(null),
  is_recurrent: type === 'additional' ? flag : joi.number().valid(0).optional(),
  total_days:
    type === 'blocked'
      ? joi.number().positive().max(366).optional().allow(null)
      : type === 'additional'
      ? joi.number().min(-366).max(366).invalid(0).required()
      : joi.number().positive().max(366).required(),
  start_date: type === 'blocked' ? isoDate.required() : isoDate.optional().allow(null),
  end_date: type === 'blocked' ? isoDate.required() : isoDate.optional().allow(null),
  notify_employees: flag,
  enable_rollover: flag,
})

export const leaveAdjustmentCreateSchema = (type: TLeaveAdjustmentType) => joi.object(adjustmentFields(type))

export const leaveAdjustmentEditSchema = (type: TLeaveAdjustmentType) =>
  joi.object({ id: joi.number().integer().positive().required(), ...adjustmentFields(type) })

export const leaveAdjustmentBulkActionSchema = joi.object({
  ids: ids.min(1).required(),
  action: joi.string().valid('delete').required(),
})
