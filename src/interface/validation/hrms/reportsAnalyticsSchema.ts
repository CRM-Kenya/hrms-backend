import { joi } from '@/infrastructure/helpers/validator'

const idParam = joi.number().integer().positive()
const day = joi.date().format('YYYY-MM-DD')
const key = joi.string().trim().max(60)
const filter = joi.object({
  property: key.required(),
  op: joi.string().valid('eq', 'neq', 'contains', 'gt', 'gte', 'lt', 'lte', 'between', 'empty', 'not_empty').required(),
  value: joi.string().allow('').max(200).optional(),
  value2: joi.string().allow('').max(200).optional(),
})
const properties = joi.array().items(key).min(1).max(60).required()
const filters = joi.array().items(filter).max(20).optional()

export const reportIdSchema = joi.object({ id: idParam.required() })

/** POST /reports-analytics/preview */
export const reportPreviewSchema = joi.object({
  object_key: key.required(), properties, filters, q: joi.string().allow('').max(100).optional(),
  page: joi.number().integer().min(1).optional(), pageSize: joi.number().integer().min(1).max(100).optional(),
  sort_by: key.optional(), sort_dir: joi.string().valid('asc', 'desc').optional(),
})

/** POST /reports-analytics/charts */
export const reportChartSchema = joi.object({ object_key: key.required(), group_by: key.required(), filters })

/** POST /reports-analytics/reports */
export const reportCreateSchema = joi.object({
  name: joi.string().trim().min(1).max(150).required(), description: joi.string().trim().allow('', null).max(500).optional(),
  object_key: key.required(), properties, filters,
})
/** PUT /reports-analytics/reports/:id */
export const reportUpdateSchema = joi.object({
  id: idParam.required(), name: joi.string().trim().min(1).max(150).required(), description: joi.string().trim().allow('', null).max(500).optional(), properties, filters,
})
export const reportRenameSchema = joi.object({ id: idParam.required(), name: joi.string().trim().min(1).max(150).required() })
export const reportShareSchema = joi.object({ id: idParam.required(), employee_ids: joi.array().items(idParam).max(100).required() })
export const reportShareDecisionSchema = joi.object({ id: idParam.required(), decision: joi.string().valid('approved', 'declined').required() })

/** POST /reports-analytics/schedules */
export const scheduleCreateSchema = joi.object({
  name: joi.string().trim().min(1).max(150).required(), report_ref: joi.string().trim().max(40).required(),
  frequency: joi.string().valid('once', 'daily', 'weekly', 'monthly').required(),
  start_date: day.required(), end_date: day.allow(null).optional(), run_time: joi.string().pattern(/^([01]\d|2[0-3]):[0-5]\d$/).required(),
  share_report: joi.boolean().required(), recipients: joi.array().items(idParam).max(100).optional(),
})

const chart = joi.object({
  id: joi.string().max(20).allow('').optional(), title: joi.string().trim().min(1).max(100).required(),
  object_key: key.required(), group_by: key.required(), chart_type: joi.string().valid('pie', 'donut', 'bar').required(),
})
const card = joi.object({
  id: joi.string().max(20).allow('').optional(), title: joi.string().trim().min(1).max(100).required(),
  object_key: key.required(), metric: joi.string().valid('count', 'sum', 'avg').required(), property: key.optional(),
})
/** POST /reports-analytics/dashboards */
export const dashboardCreateSchema = joi.object({ name: joi.string().trim().min(1).max(45).required(), description: joi.string().trim().allow('', null).max(100).optional() })
/** PUT /reports-analytics/dashboards/:id */
export const dashboardUpdateSchema = joi.object({
  id: idParam.required(), name: joi.string().trim().min(1).max(45).required(), description: joi.string().trim().allow('', null).max(100).optional(),
  charts: joi.array().items(chart).max(12).required(), cards: joi.array().items(card).max(8).required(),
})

/** PUT /reports-analytics/settings */
export const reportSettingsSchema = joi.object({
  share_requires_approval: joi.boolean().required(), approval_workflow_id: joi.number().integer().positive().allow(null).optional(),
  pii_fields: joi.array().items(joi.string().max(130)).max(1000).required(),
})
