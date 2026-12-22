import { joi } from '@/infrastructure/helpers/validator'

const id = joi.number().integer().positive()
const ids = joi.array().items(id).unique()
const date = joi.date().format('YYYY-MM-DD')
const optionalText = (max: number) => joi.string().trim().max(max).optional().allow('', null)
const text = (max: number) => joi.string().trim().max(max).required()

const attachments = joi
  .array()
  .items(joi.object({ name: joi.string().max(250).required(), path: joi.string().max(600).required() }))
  .max(5)

export const idSchema = joi.object({ id: id.required() })
export const listSchema = joi.object({
  id: id.optional(),
  page: joi.number().integer().min(1).optional(),
  pageSize: joi.number().integer().min(1).max(500).optional(),
  search: joi.string().max(120).optional().allow(''),
  case_type: joi.string().valid('case', 'grievance', 'whistle').optional(),
  status: joi.string().valid('open', 'closed', 'archived', 'sent', 'responded', 'pending', 'upheld', 'dismissed').optional(),
  severity: joi.number().valid(1, 2).optional(),
  scope: joi.string().valid('history').optional(),
})
export const overviewSchema = joi.object({ year: joi.number().integer().min(2000).max(2100).optional() })

const caseFields = {
  offence_id: id.allow(null).optional(),
  title: optionalText(500),
  description: text(10000),
  incident_date: date.required(),
  incident_time: joi.string().pattern(/^\d{2}:\d{2}(:\d{2})?$/).allow('', null).optional(),
  severity: joi.number().valid(1, 2).required(),
  employee_ids: ids.max(50).optional(),
  send_to: joi.array().items(joi.string().valid('supervisor', 'hod', 'admins', 'hr_admins')).min(1).required(),
  attachments: attachments.optional(),
}
export const caseCreateSchema = joi.object({ ...caseFields, case_type: joi.string().valid('case', 'grievance', 'whistle').optional() })
export const caseEditSchema = joi.object({ id: id.required(), ...caseFields })
export const caseActionSchema = joi.object({
  id: id.required(),
  action: joi.string().valid('escalate', 'close', 'reopen', 'archive', 'to_case').required(),
  note: optionalText(500),
})
export const commentSchema = joi.object({
  id: id.required(),
  body: text(5000),
  audience: joi.string().valid('everyone', 'admins').required(),
  attachments: attachments.optional(),
})
export const meetingSchema = joi.object({
  id: id.required(),
  meeting_id: id.optional(),
  title: joi.string().trim().max(150).optional(),
  meeting_at: joi.date().iso().optional(),
  venue: optionalText(150),
  is_held: joi.boolean().optional(),
})

export const queryIssueSchema = joi.object({
  title: text(250),
  content: text(50000),
  respond_hours: joi.number().integer().min(1).max(2000).required(),
  employee_ids: ids.min(1).max(100).required(),
  case_id: id.allow(null).optional(),
  personal_email: joi.boolean().optional(),
  attachments: attachments.optional(),
})
export const respondSchema = joi.object({ id: id.required(), response: text(10000), attachments: attachments.optional() })

export const sanctionUploadSchema = joi.object({
  affected_module: optionalText(60),
  rows: joi
    .array()
    .items(
      joi.object({
        case_no: text(60),
        staff_id: text(50),
        sanction_type: text(120),
        start_date: date.raw().required(),
        end_date: date.raw().allow('', null).optional(),
        note: optionalText(500),
      }),
    )
    .min(1)
    .max(500)
    .required(),
})

export const appealSchema = joi.object({ sanction_id: id.required(), reason: text(5000), attachments: attachments.optional() })
export const appealDecisionSchema = joi.object({
  id: id.required(),
  status: joi.string().valid('upheld', 'dismissed').required(),
  decision_note: text(1000),
})

export const concernSchema = joi.object({
  report_as: joi.string().valid('grievance', 'whistle').required(),
  title: text(250),
  description: text(10000),
  incident_date: date.required(),
  employee_ids: ids.max(20).optional(),
  attachments: attachments.optional(),
  is_anonymous: joi.boolean().optional(),
})

export const adminSchema = joi.object({ employee_ids: ids.min(1).max(50).required() })
const offence = { name: text(500), category_ids: ids.min(1).required() }
export const offenceCreateSchema = joi.object({ ...offence, organization_id: joi.number().integer().positive().optional().allow(null) })
export const offenceEditSchema = joi.object({ id: id.required(), ...offence })
export const categoryCreateSchema = joi.object({ name: text(120), organization_id: joi.number().integer().positive().optional().allow(null) })
export const categoryEditSchema = joi.object({ id: id.required(), name: text(120) })
const sanctionType = {
  name: text(120),
  description: optionalText(500),
  affected_modules: joi.array().items(joi.string().valid('Authentication', 'Payroll', 'Performance Management')).unique().required(),
}
export const sanctionTypeCreateSchema = joi.object({ ...sanctionType, organization_id: joi.number().integer().positive().optional().allow(null) })
export const sanctionTypeEditSchema = joi.object({ id: id.required(), ...sanctionType })
export const termSchema = joi.object({ default_term: text(60), current_term: text(60) })
export const settingSchema = joi.object({
  key: joi
    .string()
    .valid('id_format', 'policy_submission', 'policy_reminders', 'policy_permissions', 'policy_suspension', 'policy_appeal')
    .required(),
  value: joi.object().required(),
})
const template = {
  name: text(150),
  content: joi.string().max(50000).allow('').optional(),
  respond_hours: joi.number().integer().min(1).max(2000).allow(null).optional(),
}
export const templateCreateSchema = joi.object({ ...template, letter_type: joi.string().valid('query', 'sanction').required(), organization_id: joi.number().integer().positive().optional().allow(null) })
export const templateEditSchema = joi.object({ id: id.required(), ...template })
