import { Router } from 'express'
import { validation } from '@/infrastructure/helpers/validator'
import {
  inventoryAssetTypeSchema,
  inventorySupplierSchema,
  inventorySubAssetTypeSchema,
  assignAssetTypeSupplierSchema,
  scheduleMasterSchema,
  assignScheduleInventorySchema,
  scheduleInventoryReplacementSchema,
  scheduleSummarySchema,
} from '../validation/hrms/inventorySchema'
import * as ctrl from '../controller/hrms/inventoryController'

const routes = Router()

// Asset Types
routes.post('/asset-types', validation(inventoryAssetTypeSchema), ctrl.inventoryAssetTypeCreateController)
routes.get('/asset-types', ctrl.inventoryAssetTypeListController)
routes.get('/asset-types/:id', ctrl.inventoryAssetTypeGetByIdController)
routes.put('/asset-types/:id', validation(inventoryAssetTypeSchema), ctrl.inventoryAssetTypeEditController)
routes.delete('/asset-types/:id', ctrl.inventoryAssetTypeDeleteController)

// Suppliers
routes.post('/suppliers', validation(inventorySupplierSchema), ctrl.inventorySupplierCreateController)
routes.get('/suppliers', ctrl.inventorySupplierListController)
routes.get('/suppliers/by-asset-type/:asset_type_id', ctrl.inventorySuppliersByAssetTypeController)
routes.get('/suppliers/:id', ctrl.inventorySupplierGetByIdController)
routes.put('/suppliers/:id', validation(inventorySupplierSchema), ctrl.inventorySupplierEditController)
routes.delete('/suppliers/:id', ctrl.inventorySupplierDeleteController)

// Sub Asset Types
routes.post('/sub-asset-types', validation(inventorySubAssetTypeSchema), ctrl.inventorySubAssetTypeCreateController)
routes.get('/sub-asset-types', ctrl.inventorySubAssetTypeListController)
routes.get('/sub-asset-types/by-asset-type/:asset_type_id', ctrl.inventorySubAssetTypeListByAssetTypeController)
routes.get('/sub-asset-types/:id', ctrl.inventorySubAssetTypeGetByIdController)
routes.put('/sub-asset-types/:id', validation(inventorySubAssetTypeSchema), ctrl.inventorySubAssetTypeEditController)
routes.delete('/sub-asset-types/:id', ctrl.inventorySubAssetTypeDeleteController)

// Assign Asset Type Supplier
routes.post('/assign-asset-type-supplier', validation(assignAssetTypeSupplierSchema), ctrl.assignAssetTypeSupplierCreateController)
routes.get('/assign-asset-type-supplier', ctrl.assignAssetTypeSupplierListController)
routes.get('/assign-asset-type-supplier/:id', ctrl.assignAssetTypeSupplierGetByIdController)
routes.put('/assign-asset-type-supplier/:id', validation(assignAssetTypeSupplierSchema), ctrl.assignAssetTypeSupplierEditController)
routes.delete('/assign-asset-type-supplier/:id', ctrl.assignAssetTypeSupplierDeleteController)

// Schedule Master
routes.post('/schedule-master', validation(scheduleMasterSchema), ctrl.scheduleMasterCreateController)
routes.get('/schedule-master', ctrl.scheduleMasterListController)
routes.get('/schedule-master/:id', ctrl.scheduleMasterGetByIdController)
routes.put('/schedule-master/:id', validation(scheduleMasterSchema), ctrl.scheduleMasterEditController)
routes.delete('/schedule-master/:id', ctrl.scheduleMasterDeleteController)

// Assign Schedule Inventory
routes.post('/assign-schedule-inventory', validation(assignScheduleInventorySchema), ctrl.assignScheduleInventoryCreateController)
routes.get('/assign-schedule-inventory', ctrl.assignScheduleInventoryListController)
routes.get('/assign-schedule-inventory/employees-by-schedule/:schedule_master_id', ctrl.assignScheduleInventoryEmployeesByScheduleController)
routes.get('/assign-schedule-inventory/:id', ctrl.assignScheduleInventoryGetByIdController)
routes.put('/assign-schedule-inventory/:id', validation(assignScheduleInventorySchema), ctrl.assignScheduleInventoryEditController)
routes.delete('/assign-schedule-inventory/:id', ctrl.assignScheduleInventoryDeleteController)

// Schedule Inventory Replacements
routes.post('/schedule-inventory-replacements', validation(scheduleInventoryReplacementSchema), ctrl.scheduleInventoryReplacementCreateController)
routes.get('/schedule-inventory-replacements', ctrl.scheduleInventoryReplacementListController)
routes.get('/schedule-inventory-replacements/:id', ctrl.scheduleInventoryReplacementGetByIdController)
routes.put('/schedule-inventory-replacements/:id', validation(scheduleInventoryReplacementSchema), ctrl.scheduleInventoryReplacementEditController)
routes.delete('/schedule-inventory-replacements/:id', ctrl.scheduleInventoryReplacementDeleteController)

// Schedule Summary
routes.post('/schedule-summary', validation(scheduleSummarySchema), ctrl.scheduleSummaryCreateController)
routes.get('/schedule-summary', ctrl.scheduleSummaryListController)
routes.get('/schedule-summary/:id', ctrl.scheduleSummaryGetByIdController)
routes.put('/schedule-summary/:id', validation(scheduleSummarySchema), ctrl.scheduleSummaryEditController)
routes.delete('/schedule-summary/:id', ctrl.scheduleSummaryDeleteController)

export const inventoryRoute = routes
