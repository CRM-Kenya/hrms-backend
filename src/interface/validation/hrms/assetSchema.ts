import { joi } from '@/infrastructure/helpers/validator'

const id = joi.number().integer().positive()
const day = joi.date().format('YYYY-MM-DD')
const condition = joi.string().valid('new', 'good', 'fair', 'poor')

/** POST /hrms/assets/categories and PUT /hrms/assets/categories/:id */
export const assetCategorySchema = joi.object({
  id: joi.number().optional(),
  name: joi.string().trim().min(1).max(100).required(),
  is_active: joi.boolean().optional(),
  organization_id: id.optional().allow(null),
})

/** POST /hrms/assets and PUT /hrms/assets/:id */
export const assetSchema = joi.object({
  id: joi.number().optional(),
  asset_tag: joi.string().trim().min(1).max(60).required(),
  name: joi.string().trim().min(1).max(150).required(),
  category_id: id.required(),
  organization_id: id.optional().allow(null),
  serial_number: joi.string().trim().max(100).optional().allow('', null),
  purchase_date: day.optional().allow(null),
  purchase_cost: joi.number().min(0).max(999999999999).optional().allow(null),
  condition: condition.optional(),
  status: joi.string().valid('available', 'issued', 'under_repair', 'retired').optional(),
  notes: joi.string().max(500).optional().allow('', null),
})

/** POST /hrms/assets/:id/issue */
export const assetIssueSchema = joi.object({
  id: joi.number().required(),
  employee_id: id.required(),
  issued_on: day.optional(),
  expected_return_on: day.optional().allow(null),
  condition: condition.optional(),
  notes: joi.string().max(500).optional().allow('', null),
})

/** POST /hrms/assets/:id/return */
export const assetReturnSchema = joi.object({
  id: joi.number().required(),
  returned_on: day.optional(),
  condition: condition.required(),
  next_status: joi.string().valid('available', 'under_repair', 'retired').optional(),
  notes: joi.string().max(500).optional().allow('', null),
})
