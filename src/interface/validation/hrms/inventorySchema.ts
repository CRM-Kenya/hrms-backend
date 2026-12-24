import { joi } from '@/infrastructure/helpers/validator'

export const inventoryAssetTypeSchema = joi.object({
  id: joi.number().optional(),
  asset_name: joi.string().required(),
  code: joi.string().optional().allow('', null),
  description: joi.string().optional().allow('', null),
  is_active: joi.number().optional(),
})

export const inventorySupplierSchema = joi.object({
  id: joi.number().optional(),
  supplier_name: joi.string().required(),
  is_active: joi.number().optional(),
})

export const inventorySubAssetTypeSchema = joi.object({
  id: joi.number().optional(),
  asset_type_id: joi.number().required(),
  sub_asset_name: joi.string().required(),
  is_active: joi.number().optional(),
})

export const assignAssetTypeSupplierSchema = joi.object({
  id: joi.number().optional(),
  asset_types_id: joi.number().required(),
  suppliers_id: joi.number().required(),
  is_active: joi.number().optional(),
})

export const scheduleMasterSchema = joi.object({
  id: joi.number().optional(),
  schedule_master_name: joi.string().required(),
  is_active: joi.number().optional(),
})

export const assignScheduleInventorySchema = joi.object({
  id: joi.number().optional(),
  schedule_master_id: joi.number().required(),
  inventory_asset_types_id: joi.number().optional().allow(null),
  inventory_sub_asset_types_id: joi.number().optional().allow(null),
  inventory_suppliers_id: joi.number().optional().allow(null),
  equipment: joi.string().optional().allow('', null),
  serial_number: joi.string().optional().allow('', null),
  quantity: joi.number().optional(),
  m_offices_id: joi.number().optional().allow(null),
  delivery_date: joi.string().optional().allow('', null),
  employee_id: joi.number().optional().allow(null),
  m_department_id: joi.number().optional().allow(null),
  organization_id: joi.number().optional().allow(null),
  monthlyrental: joi.number().optional().allow(null),
  quarterly_rental: joi.number().optional().allow(null),
  unit_price: joi.number().optional().allow(null),
  is_active: joi.number().optional(),
})

export const scheduleInventoryReplacementSchema = joi.object({
  id: joi.number().optional(),
  old_assign_schedule_inventory_id: joi.number().optional().allow(null),
  old_schedule_master_id: joi.number().optional().allow(null),
  old_employee_id: joi.number().optional().allow(null),
  new_assign_schedule_inventory_id: joi.number().required(),
  new_schedule_master_id: joi.number().required(),
  new_employee_id: joi.number().required(),
  purchase_price: joi.number().optional().allow(null),
  purchase_date: joi.string().optional().allow('', null),
  replacement_date: joi.string().optional().allow('', null),
  lease_period: joi.number().optional().allow(null),
  replaced_serialnumber: joi.string().optional().allow('', null),
  replaced_monthlyrental: joi.number().optional().allow(null),
  replaced_quarterly_rental: joi.number().optional().allow(null),
  replaced_unit_price: joi.number().optional().allow(null),
  is_active: joi.number().optional(),
})

export const scheduleSummarySchema = joi.object({
  id: joi.number().optional(),
  schedule_master_id: joi.number().required(),
  inventory_asset_types_id: joi.number().optional().allow(null),
  amt_recd_bank: joi.number().optional().allow(null),
  primary_lease_start_date: joi.string().optional().allow('', null),
  primary_lease_end_date: joi.string().optional().allow('', null),
  secondary_lease_start_date: joi.string().optional().allow('', null),
  secondary_lease_end_date: joi.string().optional().allow('', null),
  invoice_interval: joi.string().optional().allow('', null),
  lease_period: joi.number().optional().allow(null),
  is_active: joi.number().optional(),
})
