import { joi } from '@/infrastructure/helpers/validator'

const holidayFields = {
  name: joi.string().trim().max(255).required(),
  location_id: joi.number().integer().positive().optional().allow(null),
  holiday_from: joi.date().format('YYYY-MM-DD').required(),
  holiday_to: joi.date().format('YYYY-MM-DD').optional().allow(null, ''),
  is_recurring: joi.number().valid(0, 1).optional(),
  move_to_next_working_day: joi.number().valid(0, 1).optional(),
}

export const publicHolidayCreateSchema = joi.object(holidayFields)

export const publicHolidayEditSchema = joi.object({ id: joi.number().required(), ...holidayFields })
