import { Op, Transaction } from 'sequelize'
import { SearchParams, TModelsArray, TModuleIncluded, TModuleIncludedWithNested, TSort } from '@/domain/types/globalTypes'
import { removedColumnsFromList } from '@/infrastructure/configs/constants/commonConstant'
import { searchSortAndPaginate } from '@/application/utils/common/searchSortAndPaginate'
import { mysqlInventoryRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mysqlInventoryRepository'
import { InventoryAssetType } from '@/infrastructure/orm/sqlize/models/InventoryAssetType'
import { InventorySupplier } from '@/infrastructure/orm/sqlize/models/InventorySupplier'
import { InventorySubAssetType } from '@/infrastructure/orm/sqlize/models/InventorySubAssetType'
import { AssignAssetTypeSupplier } from '@/infrastructure/orm/sqlize/models/AssignAssetTypeSupplier'
import { ScheduleMaster } from '@/infrastructure/orm/sqlize/models/ScheduleMaster'
import { AssignScheduleInventory } from '@/infrastructure/orm/sqlize/models/AssignScheduleInventory'
import { ScheduleInventoryReplacement } from '@/infrastructure/orm/sqlize/models/ScheduleInventoryReplacement'
import { ScheduleSummary } from '@/infrastructure/orm/sqlize/models/ScheduleSummary'
import { MOffices } from '@/infrastructure/orm/sqlize/models/MOffices'
import { Organization } from '@/infrastructure/orm/sqlize/models/Organization'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'

const buildList = async (
  page: number,
  pageSize: number,
  searchQuery: string,
  sortDirection: string,
  model: any,
  repo: any,
  transaction: Transaction,
  whereClause: any = { [Op.and]: [] },
  include: TModuleIncludedWithNested<TModelsArray> = [],
) => {
  let parsedSearch: SearchParams = {}
  let multipleSort: TSort = []
  if (searchQuery) parsedSearch = JSON.parse(searchQuery)
  if (sortDirection) multipleSort = JSON.parse(sortDirection)
  const attributes = Object.keys(model.getAttributes()).filter((c) => !removedColumnsFromList.includes(c))
  return searchSortAndPaginate(parsedSearch, page, pageSize, multipleSort, attributes, repo, transaction, include, '', '', '', whereClause)
}

export const inventoryAssetTypeCreateUseCase = async (input: any, transaction: Transaction) => {
  await mysqlInventoryRepository.assetType.create(input, transaction)
  return { success: true }
}

export const inventoryAssetTypeEditUseCase = async (id: number, input: any, transaction: Transaction) => {
  await mysqlInventoryRepository.assetType.update(id, input, transaction)
  return { success: true }
}

export const inventoryAssetTypeListUseCase = async (page: number, pageSize: number, searchQuery: string, sortDirection: string, is_active: string, transaction: Transaction) => {
  const whereClause: any = { [Op.and]: [] }
  if (is_active !== '' && is_active !== undefined) whereClause[Op.and].push({ is_active: Number(is_active) })
  return buildList(page, pageSize, searchQuery, sortDirection, InventoryAssetType, mysqlInventoryRepository.assetType, transaction, whereClause)
}

export const inventoryAssetTypeGetByIdUseCase = async (id: number, transaction: Transaction) => {
  const data = await mysqlInventoryRepository.assetType.findByPk(id, { transaction })
  return data || { message: 'Not found' }
}

export const inventoryAssetTypeDeleteUseCase = async (id: number, transaction: Transaction) => {
  await mysqlInventoryRepository.assetType.destroy(id, transaction)
  return { success: true }
}

export const inventorySupplierCreateUseCase = async (input: any, transaction: Transaction) => {
  await mysqlInventoryRepository.supplier.create(input, transaction)
  return { success: true }
}

export const inventorySupplierEditUseCase = async (id: number, input: any, transaction: Transaction) => {
  await mysqlInventoryRepository.supplier.update(id, input, transaction)
  return { success: true }
}

export const inventorySupplierListUseCase = async (page: number, pageSize: number, searchQuery: string, sortDirection: string, is_active: string, transaction: Transaction) => {
  const whereClause: any = { [Op.and]: [] }
  if (is_active !== '' && is_active !== undefined) whereClause[Op.and].push({ is_active: Number(is_active) })
  return buildList(page, pageSize, searchQuery, sortDirection, InventorySupplier, mysqlInventoryRepository.supplier, transaction, whereClause)
}

export const inventorySupplierGetByIdUseCase = async (id: number, transaction: Transaction) => {
  const data = await mysqlInventoryRepository.supplier.findByPk(id, { transaction })
  return data || { message: 'Not found' }
}

export const inventorySupplierDeleteUseCase = async (id: number, transaction: Transaction) => {
  await mysqlInventoryRepository.supplier.destroy(id, transaction)
  return { success: true }
}

export const inventorySubAssetTypeCreateUseCase = async (input: any, transaction: Transaction) => {
  await mysqlInventoryRepository.subAssetType.create(input, transaction)
  return { success: true }
}

export const inventorySubAssetTypeEditUseCase = async (id: number, input: any, transaction: Transaction) => {
  await mysqlInventoryRepository.subAssetType.update(id, input, transaction)
  return { success: true }
}

export const inventorySubAssetTypeListUseCase = async (page: number, pageSize: number, searchQuery: string, sortDirection: string, is_active: string, transaction: Transaction) => {
  const whereClause: any = { [Op.and]: [] }
  if (is_active !== '' && is_active !== undefined) whereClause[Op.and].push({ is_active: Number(is_active) })
  const include: TModuleIncludedWithNested<TModelsArray> = [
    { model: InventoryAssetType, as: 'assetType', attributes: ['id', 'asset_name', 'code', 'description', 'is_active'] },
  ]
  return buildList(page, pageSize, searchQuery, sortDirection, InventorySubAssetType, mysqlInventoryRepository.subAssetType, transaction, whereClause, include)
}

export const inventorySubAssetTypeGetByIdUseCase = async (id: number, transaction: Transaction) => {
  const data = await mysqlInventoryRepository.subAssetType.findByPk(id, { transaction })
  return data || { message: 'Not found' }
}

export const inventorySubAssetTypeListByAssetTypeUseCase = async (assetTypeId: number, transaction: Transaction) => {
  const data = await InventorySubAssetType.findAll({
    where: { asset_type_id: assetTypeId, is_active: 1 },
    attributes: ['id', 'asset_type_id', 'sub_asset_name', 'is_active'],
    order: [['sub_asset_name', 'ASC']],
    transaction,
    raw: true,
  })
  return data
}

export const inventorySuppliersByAssetTypeUseCase = async (assetTypeId: number, transaction: Transaction) => {
  const data = await AssignAssetTypeSupplier.findAll({
    where: { asset_types_id: assetTypeId },
    include: [
      { model: InventorySupplier, as: 'supplier', attributes: ['id', 'supplier_name', 'is_active'], where: { is_active: 1 }, required: true },
    ],
    attributes: ['id'],
    transaction,
  })
  return data.map((r: any) => (r as any).supplier).filter(Boolean)
}

export const inventorySubAssetTypeDeleteUseCase = async (id: number, transaction: Transaction) => {
  await mysqlInventoryRepository.subAssetType.destroy(id, transaction)
  return { success: true }
}

export const assignAssetTypeSupplierCreateUseCase = async (input: any, transaction: Transaction) => {
  await mysqlInventoryRepository.assignAssetTypeSupplier.create(input, transaction)
  return { success: true }
}

export const assignAssetTypeSupplierEditUseCase = async (id: number, input: any, transaction: Transaction) => {
  await mysqlInventoryRepository.assignAssetTypeSupplier.update(id, input, transaction)
  return { success: true }
}

export const assignAssetTypeSupplierListUseCase = async (page: number, pageSize: number, searchQuery: string, sortDirection: string, is_active: string, transaction: Transaction) => {
  const whereClause: any = { [Op.and]: [] }
  if (is_active !== '' && is_active !== undefined) whereClause[Op.and].push({ is_active: Number(is_active) })
  const include: TModuleIncludedWithNested<TModelsArray> = [
    { model: InventoryAssetType, as: 'assetType', attributes: ['id', 'asset_name', 'code', 'description', 'is_active'] },
    { model: InventorySupplier, as: 'supplier', attributes: ['id', 'supplier_name', 'is_active'] },
  ]
  return buildList(page, pageSize, searchQuery, sortDirection, AssignAssetTypeSupplier, mysqlInventoryRepository.assignAssetTypeSupplier, transaction, whereClause, include)
}

export const assignAssetTypeSupplierGetByIdUseCase = async (id: number, transaction: Transaction) => {
  const data = await mysqlInventoryRepository.assignAssetTypeSupplier.findByPk(id, { transaction })
  return data || { message: 'Not found' }
}

export const assignAssetTypeSupplierDeleteUseCase = async (id: number, transaction: Transaction) => {
  await mysqlInventoryRepository.assignAssetTypeSupplier.destroy(id, transaction)
  return { success: true }
}

export const scheduleMasterCreateUseCase = async (input: any, transaction: Transaction) => {
  await mysqlInventoryRepository.scheduleMaster.create(input, transaction)
  return { success: true }
}

export const scheduleMasterEditUseCase = async (id: number, input: any, transaction: Transaction) => {
  await mysqlInventoryRepository.scheduleMaster.update(id, input, transaction)
  return { success: true }
}

export const scheduleMasterListUseCase = async (page: number, pageSize: number, searchQuery: string, sortDirection: string, is_active: string, transaction: Transaction) => {
  const whereClause: any = { [Op.and]: [] }
  if (is_active !== '' && is_active !== undefined) whereClause[Op.and].push({ is_active: Number(is_active) })
  return buildList(page, pageSize, searchQuery, sortDirection, ScheduleMaster, mysqlInventoryRepository.scheduleMaster, transaction, whereClause)
}

export const scheduleMasterGetByIdUseCase = async (id: number, transaction: Transaction) => {
  const data = await mysqlInventoryRepository.scheduleMaster.findByPk(id, { transaction })
  return data || { message: 'Not found' }
}

export const scheduleMasterDeleteUseCase = async (id: number, transaction: Transaction) => {
  await mysqlInventoryRepository.scheduleMaster.destroy(id, transaction)
  return { success: true }
}

export const assignScheduleInventoryCreateUseCase = async (input: any, transaction: Transaction) => {
  await mysqlInventoryRepository.assignScheduleInventory.create(input, transaction)
  return { success: true }
}

export const assignScheduleInventoryEditUseCase = async (id: number, input: any, transaction: Transaction) => {
  await mysqlInventoryRepository.assignScheduleInventory.update(id, input, transaction)
  return { success: true }
}

export const assignScheduleInventoryListUseCase = async (
  page: number,
  pageSize: number,
  searchQuery: string,
  sortDirection: string,
  is_active: string,
  transaction: Transaction,
) => {
  // Base include (same as before)
  const include: TModuleIncludedWithNested<TModelsArray> = [
    { model: ScheduleMaster, as: 'scheduleMaster', attributes: ['id', 'schedule_master_name', 'is_active'] },
    { model: InventoryAssetType, as: 'assetType', attributes: ['id', 'asset_name', 'code', 'description', 'is_active'] },
    { model: InventorySubAssetType, as: 'subAssetType', attributes: ['id', 'asset_type_id', 'sub_asset_name', 'is_active'], required: false },
    { model: InventorySupplier, as: 'supplier', attributes: ['id', 'supplier_name', 'is_active'] },
    { model: MOffices, as: 'office', attributes: ['id', 'name'], required: false },
    { model: Employee, as: 'employee', attributes: ['id', 'employee_name'], required: false },
    { model: Department, as: 'department', attributes: ['id', 'name'], required: false },
    { model: Organization, as: 'organization', attributes: ['id', 'name', 'short_name'], required: false },
  ]

  // Special handling: employee_id = 0 in searchQuery should mean "employee_id IS NULL OR employee_id = 0"
  let effectiveSearchQuery = searchQuery
  let whereClause: any = { [Op.and]: [] }

  if (is_active !== '' && is_active !== undefined) whereClause[Op.and].push({ is_active: Number(is_active) })

  try {
    if (searchQuery) {
      const parsed = JSON.parse(searchQuery)

      /**
       * Relationship filters coming from frontend are passed as keys like:
       *  - scheduleMaster: [1]
       *  - supplier: [16]
       * These are NOT root columns, so searchSortAndPaginate ignores them.
       * Translate them into FK column filters here.
       */
      const relationKeyToFkColumn: Record<string, string> = {
        scheduleMaster: 'schedule_master_id',
        assetType: 'inventory_asset_types_id',
        subAssetType: 'inventory_sub_asset_types_id',
        supplier: 'inventory_suppliers_id',
        office: 'm_offices_id',
        employee: 'employee_id',
        department: 'm_department_id',
        organization: 'organization_id',
      }

      for (const [key, fkColumn] of Object.entries(relationKeyToFkColumn)) {
        if (typeof parsed?.[key] === 'undefined') continue
        const rawVal = parsed[key]
        delete parsed[key]

        const values = Array.isArray(rawVal) ? rawVal : [rawVal]
        const cleaned = values
          .map((v: any) => (typeof v === 'string' ? v.trim() : v))
          .filter((v: any) => v !== '' && v !== null && typeof v !== 'undefined')

        if (cleaned.length > 0) {
          whereClause[Op.and].push({ [fkColumn]: { [Op.in]: cleaned } })
        }
      }

      if (parsed && typeof parsed.employee_id !== 'undefined' && parsed.employee_id === 0) {
        // Remove employee_id from the generic search filters so it doesn't get processed as "LIKE '%0%'"
        delete parsed.employee_id
        effectiveSearchQuery = JSON.stringify(parsed)

        // Add explicit OR condition for (employee_id IS NULL OR employee_id = 0)
        whereClause[Op.and].push({
          [Op.or]: [{ employee_id: null }, { employee_id: 0 }],
        })
      } else {
        effectiveSearchQuery = JSON.stringify(parsed)
      }
    }
  } catch {
    // If parsing fails, fall back to original behavior (no extra whereClause)
    effectiveSearchQuery = searchQuery
  }

  return buildList(
    page,
    pageSize,
    effectiveSearchQuery,
    sortDirection,
    AssignScheduleInventory,
    mysqlInventoryRepository.assignScheduleInventory,
    transaction,
    whereClause,
    include,
  )
}

export const assignScheduleInventoryGetByIdUseCase = async (id: number, transaction: Transaction) => {
  const data = await mysqlInventoryRepository.assignScheduleInventory.findByPk(id, { transaction })
  return data || { message: 'Not found' }
}

export const assignScheduleInventoryDeleteUseCase = async (id: number, transaction: Transaction) => {
  await mysqlInventoryRepository.assignScheduleInventory.destroy(id, transaction)
  return { success: true }
}

/** Get distinct employees assigned to a schedule (for dropdown in replacement form) */
export const assignScheduleInventoryEmployeesByScheduleUseCase = async (scheduleMasterId: number, transaction: Transaction) => {
  const rows = await AssignScheduleInventory.findAll({
    where: { schedule_master_id: scheduleMasterId, employee_id: { [Op.ne]: null } },
    attributes: ['employee_id'],
    include: [
      { model: Employee, as: 'employee', attributes: ['id', 'employee_name'], required: true },
    ],
    transaction,
    raw: false,
  })
  const seen = new Set<number>()
  const result: { id: number; employee_name: string }[] = []
  for (const r of rows) {
    const emp = (r as any).employee
    if (emp && emp.id && !seen.has(emp.id)) {
      seen.add(emp.id)
      result.push({ id: emp.id, employee_name: emp.employee_name })
    }
  }
  result.sort((a, b) => (a.employee_name || '').localeCompare(b.employee_name || ''))
  return result
}

export const scheduleInventoryReplacementCreateUseCase = async (input: any, transaction: Transaction) => {
  await mysqlInventoryRepository.scheduleInventoryReplacement.create(input, transaction)
  return { success: true }
}

export const scheduleInventoryReplacementEditUseCase = async (id: number, input: any, transaction: Transaction) => {
  await mysqlInventoryRepository.scheduleInventoryReplacement.update(id, input, transaction)
  return { success: true }
}

export const scheduleInventoryReplacementListUseCase = async (page: number, pageSize: number, searchQuery: string, sortDirection: string, is_active: string, transaction: Transaction) => {
  const whereClause: any = { [Op.and]: [] }
  if (is_active !== '' && is_active !== undefined) whereClause[Op.and].push({ is_active: Number(is_active) })
  let effectiveSearchQuery = searchQuery
  const assignScheduleInventoryAttrs = ['id', 'schedule_master_id', 'inventory_asset_types_id', 'inventory_sub_asset_types_id', 'inventory_suppliers_id', 'equipment', 'serial_number', 'quantity']
  const assignScheduleInventoryInclude = [
    { model: ScheduleMaster, as: 'scheduleMaster', attributes: ['id', 'schedule_master_name'] },
    { model: InventoryAssetType, as: 'assetType', attributes: ['id', 'asset_name', 'code', 'description'] },
    { model: InventorySubAssetType, as: 'subAssetType', attributes: ['id', 'sub_asset_name'] },
    { model: InventorySupplier, as: 'supplier', attributes: ['id', 'supplier_name'] },
  ]
  const include: TModuleIncludedWithNested<TModelsArray> = [
    { model: ScheduleMaster, as: 'oldScheduleMaster', attributes: ['id', 'schedule_master_name'], required: false },
    { model: ScheduleMaster, as: 'newScheduleMaster', attributes: ['id', 'schedule_master_name'], required: false },
    { model: Employee, as: 'employee', attributes: ['id', 'employee_name'], required: false },
    {
      model: AssignScheduleInventory,
      as: 'oldAssignScheduleInventory',
      attributes: ['id', 'serial_number', 'equipment'],
      include: [{ model: ScheduleMaster, as: 'scheduleMaster', attributes: ['id', 'schedule_master_name'] }],
      required: false,
    },
    {
      model: AssignScheduleInventory,
      as: 'newAssignScheduleInventory',
      attributes: assignScheduleInventoryAttrs,
      include: assignScheduleInventoryInclude,
    },
  ]

  /**
   * searchSortAndPaginate only filters root columns.
   * Convert relation-style keys coming from frontend into FK column filters.
   */
  try {
    if (searchQuery) {
      const parsed = JSON.parse(searchQuery)

      const relationKeyToFkColumn: Record<string, string> = {
        // dropdown filters (new_* columns)
        employee: 'new_employee_id',
        scheduleMaster: 'new_schedule_master_id',

        // explicit old/new schedule filters (if provided)
        oldScheduleMaster: 'old_schedule_master_id',
        newScheduleMaster: 'new_schedule_master_id',

        // serial number filters
        oldAssignScheduleInventory: 'old_assign_schedule_inventory_id',
        newAssignScheduleInventory: 'new_assign_schedule_inventory_id',
      }

      for (const [key, fkColumn] of Object.entries(relationKeyToFkColumn)) {
        if (typeof parsed?.[key] === 'undefined') continue
        const rawVal = parsed[key]
        delete parsed[key]

        const values = Array.isArray(rawVal) ? rawVal : [rawVal]
        const cleaned = values
          .map((v: any) => (typeof v === 'string' ? v.trim() : v))
          .filter((v: any) => v !== '' && v !== null && typeof v !== 'undefined')

        if (cleaned.length > 0) {
          whereClause[Op.and].push({ [fkColumn]: { [Op.in]: cleaned } })
        }
      }

      effectiveSearchQuery = JSON.stringify(parsed)
    }
  } catch {
    effectiveSearchQuery = searchQuery
  }

  return buildList(page, pageSize, effectiveSearchQuery, sortDirection, ScheduleInventoryReplacement, mysqlInventoryRepository.scheduleInventoryReplacement, transaction, whereClause, include)
}

export const scheduleInventoryReplacementGetByIdUseCase = async (id: number, transaction: Transaction) => {
  const data = await mysqlInventoryRepository.scheduleInventoryReplacement.findByPk(id, { transaction })
  return data || { message: 'Not found' }
}

export const scheduleInventoryReplacementDeleteUseCase = async (id: number, transaction: Transaction) => {
  await mysqlInventoryRepository.scheduleInventoryReplacement.destroy(id, transaction)
  return { success: true }
}

export const scheduleSummaryCreateUseCase = async (input: any, transaction: Transaction) => {
  await mysqlInventoryRepository.scheduleSummary.create(input, transaction)
  return { success: true }
}

export const scheduleSummaryEditUseCase = async (id: number, input: any, transaction: Transaction) => {
  await mysqlInventoryRepository.scheduleSummary.update(id, input, transaction)
  return { success: true }
}

export const scheduleSummaryListUseCase = async (page: number, pageSize: number, searchQuery: string, sortDirection: string, is_active: string, transaction: Transaction) => {
  const whereClause: any = { [Op.and]: [] }
  if (is_active !== '' && is_active !== undefined) whereClause[Op.and].push({ is_active: Number(is_active) })
  const include: TModuleIncludedWithNested<TModelsArray> = [
    { model: ScheduleMaster, as: 'scheduleMaster', attributes: ['id', 'schedule_master_name', 'is_active'] },
    { model: InventoryAssetType, as: 'assetType', attributes: ['id', 'asset_name', 'code', 'description', 'is_active'] },
  ]
  return buildList(page, pageSize, searchQuery, sortDirection, ScheduleSummary, mysqlInventoryRepository.scheduleSummary, transaction, whereClause, include)
}

export const scheduleSummaryGetByIdUseCase = async (id: number, transaction: Transaction) => {
  const data = await mysqlInventoryRepository.scheduleSummary.findByPk(id, { transaction })
  return data || { message: 'Not found' }
}

export const scheduleSummaryDeleteUseCase = async (id: number, transaction: Transaction) => {
  await mysqlInventoryRepository.scheduleSummary.destroy(id, transaction)
  return { success: true }
}
