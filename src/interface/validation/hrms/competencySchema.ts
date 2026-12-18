import { joi } from '@/infrastructure/helpers/validator'

const id = joi.number().integer().positive()
const ids = (max: number) => joi.array().items(id).unique().min(1).max(max)
const date = joi.date().format('YYYY-MM-DD')
const optionalText = (max: number) => joi.string().trim().max(max).optional().allow('', null)

export const idSchema = joi.object({ id: id.required() })
export const pagingSchema = joi.object({
  page: joi.number().integer().min(1).optional(),
  pageSize: joi.number().integer().min(1).max(500).optional(),
  status: joi.string().valid('pending', 'reviewed', 'declined').optional(),
})

export const categorySchema = joi.object({ id: id.optional(), title: joi.string().trim().min(1).max(120).required(), description: joi.string().trim().min(1).max(1000).required() })
export const statusSchema = joi.object({ ids: ids(500).required(), is_active: joi.number().valid(0, 1).required() })

export const competencySchema = joi.object({
  id: id.optional(),
  name: joi.string().trim().min(1).max(120).required(),
  category_id: id.required(),
  description: optionalText(1000),
  weight: joi.number().min(1).max(100).allow(null).optional(),
})
export const libraryUploadSchema = joi.object({
  dry_run: joi.boolean().optional(),
  rows: joi.array().items(joi.object({ competency: joi.string().allow('').max(500), category: joi.string().allow('').max(500), description: joi.string().allow('').max(5000) })).min(1).max(2000).required(),
})

export const settingsSchema = joi.object({ weighted: joi.boolean().required(), manager_share: joi.number().integer().min(0).max(100).required(), decimals: joi.number().integer().min(0).max(3).required() })

export const roleQuerySchema = joi.object({ department_id: id.required(), job_role_id: id.required() })
export const roleUploadSchema = joi.object({
  department_id: id.required(),
  job_role_id: id.required(),
  file_name: joi.string().max(250).required(),
  dry_run: joi.boolean().optional(),
  rows: joi
    .array()
    .items(joi.object({ competency: joi.string().allow('').max(500), level: joi.alternatives(joi.string().allow(''), joi.number()), severity: joi.string().allow('').max(50), days: joi.alternatives(joi.string().allow(''), joi.number()) }))
    .min(1)
    .max(2000)
    .required(),
})

export const startSchema = joi.object({ employee_ids: ids(200).required(), due_date: date.required(), note: optionalText(500), competency_ids: ids(100).optional() })
export const summarySchema = joi.object({ employee_ids: joi.string().pattern(/^\d+(,\d+)*$/).max(2000).required() })
export const ratingsSchema = joi.object({
  id: id.required(),
  items: joi.array().items(joi.object({ competency_id: id.required(), rating: joi.number().integer().min(1).max(5).required(), comment: optionalText(1000) })).min(1).max(100).required(),
})
export const decisionSchema = joi.object({ id: id.required(), action: joi.string().valid('approve', 'decline').required(), due_date: date.optional(), note: optionalText(500) })
export const employeeIdSchema = joi.object({ employee_id: id.required() })
export const analysisSchema = joi.object({ employee_ids: joi.string().pattern(/^\d+(,\d+)*$/).max(2000).required() })
export const gapSchema = joi.object({ competency_id: id.required() })
export const savedAnalysisSchema = joi.object({ title: joi.string().trim().min(1).max(120).required(), employee_ids: ids(500).required() })
export const myRequestSchema = joi.object({ competency_ids: ids(50).required(), note: optionalText(500) })
