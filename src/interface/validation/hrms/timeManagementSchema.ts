import { joi } from '@/infrastructure/helpers/validator'

const id = joi.number().integer().positive()
const day = joi.date().format('YYYY-MM-DD')
const time = joi.string().pattern(/^([01]\d|2[0-3]):[0-5]\d$/).message('Use the time as HH:mm')

/** POST /hrms/time/my/requests */
export const timeRequestSchema = joi.object({
  type: joi.string().valid('lateness', 'absence').required(),
  date: day.required(),
  expected_time: time.allow(null).optional(),
  reason: joi.string().trim().min(1).max(500).required(),
})

/** PUT /hrms/time/team/requests/:id */
export const timeRequestDecisionSchema = joi.object({
  id: joi.number().required(),
  decision: joi.string().valid('approve', 'decline').required(),
  comment: joi.string().max(500).optional().allow('', null),
})

/** POST /hrms/time/shifts and PUT /hrms/time/shifts/:id */
export const shiftSchema = joi.object({
  id: joi.number().optional(),
  name: joi.string().trim().min(1).max(100).required(),
  start_time: time.required(),
  end_time: time.required(),
  grace_minutes: joi.number().integer().min(0).max(240).optional(),
  location: joi.string().trim().max(150).optional().allow('', null),
  is_active: joi.boolean().optional(),
  /** the organization of a new shift (the admin's only one when left out) */
  organization_id: joi.number().integer().positive().optional().allow(null),
})

/** PUT and DELETE-style /hrms/time/roster */
export const rosterSchema = joi.object({
  employee_ids: joi.array().items(id).min(1).max(200).required(),
  shift_id: id.optional(),
  from: day.required(),
  to: day.required(),
  weekdays: joi.array().items(joi.number().integer().min(0).max(6)).max(7).optional(),
})

/** PUT /hrms/time/attendance */
export const attendanceSchema = joi.object({
  employee_id: id.required(),
  work_date: day.required(),
  status: joi.string().valid('on_time', 'late', 'absent').optional(),
  clock_in: time.allow(null).optional(),
  clock_out: time.allow(null).optional(),
})
