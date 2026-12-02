import { Schema } from 'joi'
import { joi } from '@/infrastructure/helpers/validator'
import { mysqlDateFormat } from '@/infrastructure/configs/constants/commonConstant'

const ticketSchema = joi.object({
  ticket_by: joi.string().valid('Company', 'Own'),
  ticket_for: joi.string().valid('Self', 'Family', 'Both'),
  shortage_days: joi.number().allow(null),
  entitled_tickets: joi.number().allow(null),
  entitled_sector: joi.string().max(50).optional(),
  airline_id: joi.number().optional(),
  passage: joi.number().required().optional(),
})
const QuerySchema = joi.object({
  approver_id:  joi.number().optional(),
  leave_req_id: joi.number().optional()
})
// B107: with policy_id the request follows the leave policy (dates and leave type are calculated)
const requiredWithoutPolicy = <T extends Schema>(schema: T) =>
  joi.when('policy_id', { is: joi.exist(), then: schema.optional(), otherwise: schema.required() })

export const leaveRequestSchema = joi.object({
  id: joi.number(),
  policy_id: joi.number().integer().positive().optional(),
  start_date: joi.when('policy_id', { is: joi.exist(), then: joi.date().format(mysqlDateFormat).required(), otherwise: joi.any().strip() }),
  duration: joi.when('policy_id', { is: joi.exist(), then: joi.number().positive().required(), otherwise: joi.any().strip() }),
  duration_unit: joi.string().valid('days', 'hours').optional(),
  relief_officer_id: joi.number().integer().positive().optional().allow(null),
  handover_note: joi.string().max(5000).optional().allow(null, ''),
  req_type_id: requiredWithoutPolicy(joi.number()),
  status_id: joi.number().optional(),
  from_date: requiredWithoutPolicy(joi.date().format(mysqlDateFormat)),
  to_date: requiredWithoutPolicy(joi.date().format(mysqlDateFormat)),
  leaving_date: joi.date().format(mysqlDateFormat).optional(),
  joining_date: joi.date().format(mysqlDateFormat).optional(),
  total_days: joi.number().allow(null),
  reason: joi.when('policy_id', { is: joi.exist(), then: joi.string().max(1000).optional().allow(''), otherwise: joi.string().max(1000).required() }),
  relationship: joi.string().max(50).allow(null),
  settlement: joi.string().valid('Settlement', 'No Settlement').optional(),
  start_half_day: joi.boolean().default(false),
  end_half_day: joi.boolean().default(false),
  air_ticket: joi.boolean().default(false),
  include_holiday_weekend: joi.boolean().default(false),
  remarks: joi.string().max(1000).allow(null),
  air_ticket_details: joi.array().items(ticketSchema),
  approved_by_manager: joi.number().optional(),
  approved_by_hr: joi.number().optional(),
  approved_by_supervisor: joi.number().optional(),
  rejected_by: joi.number().optional(),
  status_by_supervisor: joi.number().optional(),
  status_by_manager: joi.number().optional(),
  status_by_hr: joi.number().optional(),
  emp_id: joi.number().optional(),
  QuerySchema: joi.array().items(QuerySchema).optional(),
})

export const leaveRequestEditSchema = joi.object({
  id: joi.number(),
  req_type_id: joi.number().optional(),
  status_id: joi.number().optional(),
  from_date: joi.date().format(mysqlDateFormat).optional(),
  to_date: joi.date().format(mysqlDateFormat).optional(),
  leaving_date: joi.date().format(mysqlDateFormat).optional(),
  joining_date: joi.date().format(mysqlDateFormat).optional(),
  total_days: joi.number().allow(null),
  reason: joi.string().max(1000).optional(),
  relationship: joi.string().max(50).allow(null).optional(),
  settlement: joi.string().valid('Settlement', 'No Settlement').optional(),
  start_half_day: joi.boolean().default(false).optional(),
  end_half_day: joi.boolean().default(false).optional(),
  air_ticket: joi.boolean().default(false).optional(),
  include_holiday_weekend: joi.boolean().default(false).optional(),
  remarks: joi.string().max(1000).allow(null).optional(),
  air_ticket_details: joi.array().items(ticketSchema).optional(),
  approved_by_manager: joi.number().optional(),
  approved_by_hr: joi.number().optional(),
  approved_by_supervisor: joi.number().optional(),
  rejected_by: joi.number().optional(),
  status_by_supervisor: joi.number().optional(),
  status_by_manager: joi.number().optional(),
  emp_id: joi.number().optional(),
  status_by_hr: joi.number().optional(),
  QuerySchema: joi.array().items(QuerySchema).optional(),
})

/* ------------------------------ B107 HRMS leave (/api/v1/hrms/leave) ------------------------------ */

const id = joi.number().integer().positive()
const comment = joi.string().trim().max(1000).optional().allow(null, '')
const isoDate = joi.date().format('YYYY-MM-DD')

const applyFields = {
  policy_id: id.required(),
  start_date: isoDate.required(),
  duration: joi.number().positive().max(732).required(),
  duration_unit: joi.string().valid('days', 'hours').optional(),
}

export const leaveCalculateSchema = joi.object({ ...applyFields, request_id: id.optional().allow(null) })

/** multipart form: values arrive as text and are converted by joi */
export const leaveApplySchema = joi.object({
  ...applyFields,
  reason: joi.string().trim().max(1000).optional().allow(null, ''),
  relief_officer_id: id.optional().allow(null, ''),
  handover_note: joi.string().trim().max(5000).optional().allow(null, ''),
})

/** PUT /hrms/leave/my/requests/{id}: same fields as Apply for Leave */
export const leaveEditSchema = leaveApplySchema.keys({ id: id.required() })

export const leaveDecisionSchema = joi.object({ id: id.required(), comment })

export const leaveRerouteSchema = joi.object({
  id: id.required(),
  step_id: id.optional().allow(null),
  approver_id: id.required(),
  comment,
})

export const leaveReliefOfficerSchema = joi.object({ id: id.required(), relief_officer_id: id.allow(null).required() })

export const leaveCancelSchema = joi.object({ id: id.required(), reason: comment })

export const leaveReliefRespondSchema = joi.object({ id: id.required(), action: joi.string().valid('accept', 'decline').required(), comment })

export const leaveMyResumptionSchema = joi.object({ id: id.required(), actual_resumption_date: isoDate.required(), remarks: comment })

export const leaveResumptionDecisionSchema = joi.object({
  id: id.required(),
  action: joi.string().valid('confirm', 'decline').required(),
  actual_resumption_date: isoDate.optional().allow(null),
  remarks: comment,
})

export const leaveIdParamSchema = joi.object({ id: id.required() })
