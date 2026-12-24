import joi from 'joi'

const id = joi.number().integer().positive()
const date = joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/)
const text = (max: number) => joi.string().trim().max(max).allow('', null)

export const trainingListSchema = joi.object({
  page: joi.number().integer().min(1).optional(),
  pageSize: joi.number().integer().min(1).max(500).optional(),
  search: joi.string().trim().max(100).allow('').optional(),
  status: joi.string().valid('planned', 'open', 'in_progress', 'completed', 'cancelled').optional(),
  calendar_year: joi.number().integer().min(2000).max(2100).optional(),
  category: joi.string().trim().max(50).optional(),
  from: date.optional(),
  to: date.optional(),
})

const programBody = {
  title: joi.string().trim().max(200).required(),
  description: text(5000),
  category: text(50),
  provider: text(200),
  delivery_mode: joi.string().valid('in_person', 'online', 'hybrid').allow(null).optional(),
  venue: text(200),
  start_date: date.required(),
  end_date: date.required(),
  cpd_hours: joi.number().min(0).max(999).allow(null).optional(),
  capacity: joi.number().integer().min(1).max(100000).allow(null).optional(),
  calendar_year: joi.number().integer().min(2000).max(2100).allow(null).optional(),
}
export const trainingProgramCreateSchema = joi.object({ ...programBody, organization_id: id.optional(), id: joi.any().strip() })
export const trainingProgramEditSchema = joi.object({ id: id.required(), ...programBody, organization_id: joi.any().strip() })
export const trainingStatusSchema = joi.object({ id: id.required(), status: joi.string().valid('planned', 'open', 'in_progress', 'completed', 'cancelled').required() })
export const trainingNominateSchema = joi.object({ id: id.required(), employee_ids: joi.array().items(id).min(1).max(500).required() })
export const trainingCertificatesSchema = joi.object({ id: id.required(), template_id: id.optional(), participant_ids: joi.array().items(id).min(1).max(500).optional() })
export const trainingFeedbackSchema = joi.object({
  id: id.required(),
  survey_id: id.required(),
  start_date: date.optional(),
  end_date: date.required(),
  is_anonymous: joi.boolean().optional(),
})
export const trainingParticipantSchema = joi.object({
  id: id.required(),
  status: joi.string().valid('nominated', 'enrolled', 'attended', 'completed', 'absent', 'withdrawn').required(),
  cpd_hours_awarded: joi.number().min(0).max(999).allow(null).optional(),
})

export const trainingSettingsSchema = joi.object({ approval_workflow_id: id.allow(null).optional() })
export const trainingRequestListSchema = joi.object({
  page: joi.number().integer().min(1).optional(),
  pageSize: joi.number().integer().min(1).max(500).optional(),
  search: joi.string().trim().max(100).allow('').optional(),
  status: joi.string().valid('pending', 'approved', 'declined', 'cancelled').optional(),
})
export const trainingRequestDecisionSchema = joi.object({
  id: id.required(),
  decision: joi.string().valid('approve', 'decline').required(),
  comment: joi.string().trim().max(1000).allow('', null).optional(),
})
export const myTrainingApplySchema = joi.object({
  training_program_id: id.allow(null).optional(),
  requested_title: joi.string().trim().max(200).allow('', null).optional(),
  justification: joi.string().trim().max(5000).allow('', null).optional(),
  estimated_cost: joi.number().min(0).max(1000000000).allow(null).optional(),
})

const priority = joi.string().valid('low', 'medium', 'high')
export const cpdListSchema = joi.object({
  page: joi.number().integer().min(1).optional(),
  pageSize: joi.number().integer().min(1).max(500).optional(),
  search: joi.string().trim().max(100).allow('').optional(),
  year: joi.number().integer().min(2000).max(2100).optional(),
})
export const cpdAllocateSchema = joi.object({
  year: joi.number().integer().min(2000).max(2100).required(),
  required_hours: joi.number().min(0).max(999).required(),
  employee_ids: joi.array().items(id).max(2000).optional(),
  all_employees: joi.boolean().optional(),
})
export const cpdUpdateSchema = joi.object({ id: id.required(), required_hours: joi.number().min(0).max(999).required() })
export const myCpdSchema = joi.object({ year: joi.number().integer().min(2000).max(2100).optional() })
export const needListSchema = joi.object({
  page: joi.number().integer().min(1).optional(),
  pageSize: joi.number().integer().min(1).max(500).optional(),
  search: joi.string().trim().max(100).allow('').optional(),
  status: joi.string().valid('open', 'planned', 'closed').optional(),
  priority: priority.optional(),
})
export const needCreateSchema = joi.object({
  employee_id: id.required(),
  need_title: joi.string().trim().max(200).required(),
  description: joi.string().trim().max(5000).allow('', null).optional(),
  priority: priority.optional(),
})
export const needUpdateSchema = joi.object({
  id: id.required(),
  need_title: joi.string().trim().max(200).required(),
  description: joi.string().trim().max(5000).allow('', null).optional(),
  priority: priority.optional(),
  status: joi.string().valid('open', 'planned', 'closed').optional(),
  training_program_id: id.allow(null).optional(),
})
export const myNeedCreateSchema = joi.object({
  need_title: joi.string().trim().max(200).required(),
  description: joi.string().trim().max(5000).allow('', null).optional(),
  priority: priority.optional(),
})
