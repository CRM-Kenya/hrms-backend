import joi from 'joi'

const id = joi.number().integer().min(1)
const date = joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/)
const category = joi.string().valid('fraud', 'corruption', 'harassment', 'safety', 'misconduct', 'data_misuse', 'other')
const status = joi.string().valid('received', 'under_review', 'investigation', 'resolved', 'closed', 'dismissed')
const priority = joi.string().valid('low', 'medium', 'high')
const actionType = joi.string().valid('note', 'investigation', 'evidence', 'interview', 'decision', 'corrective_action', 'escalation')

export const wbSubmitSchema = joi.object({
  category: category.required(),
  subject: joi.string().trim().min(3).max(200).required(),
  description: joi.string().trim().min(10).max(5000).required(),
  incident_date: date.allow('', null).optional(),
  persons_involved: joi.string().trim().max(500).allow('', null).optional(),
  is_anonymous: joi.boolean().optional(),
})
export const wbTrackSchema = joi.object({ tracking_code: joi.string().trim().min(12).max(20).required() })
export const wbListSchema = joi.object({
  page: joi.number().integer().min(1).optional(),
  pageSize: joi.number().integer().min(1).max(200).optional(),
  search: joi.string().trim().max(100).allow('').optional(),
  status: status.optional(),
  category: category.optional(),
  priority: priority.optional(),
})
export const wbReportUpdateSchema = joi
  .object({
    id: id.required(),
    status: status.optional(),
    priority: priority.optional(),
    assigned_to: id.allow(null).optional(),
    resolution: joi.string().trim().max(5000).allow('', null).optional(),
  })
  .or('status', 'priority', 'assigned_to', 'resolution')
export const wbActionAddSchema = joi.object({
  id: id.required(),
  action_type: actionType.required(),
  details: joi.string().trim().min(2).max(5000).required(),
  action_date: date.allow('', null).optional(),
  due_date: date.allow('', null).optional(),
  visible_to_reporter: joi.boolean().optional(),
})
export const wbActionUpdateSchema = joi
  .object({
    id: id.required(),
    status: joi.string().valid('open', 'completed', 'cancelled').optional(),
    details: joi.string().trim().min(2).max(5000).optional(),
    due_date: date.allow('', null).optional(),
    visible_to_reporter: joi.boolean().optional(),
  })
  .or('status', 'details', 'due_date', 'visible_to_reporter')
export const wbHandlerListSchema = joi.object({ page: joi.number().integer().min(1).optional(), pageSize: joi.number().integer().min(1).max(200).optional() })
export const wbHandlerAddSchema = joi.object({ employee_id: id.required(), organization_id: id.optional() })
