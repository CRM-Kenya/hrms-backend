import { NextFunction, Request, Response } from 'express'
import { ParamsDictionary } from 'express-serve-static-core'
import { ParsedQs } from 'qs'
import { Transaction } from 'sequelize'
import {
  PostApiV1HrmsInventoryAssetTypesBody,
  GetApiV1HrmsInventoryAssetTypesParams,
  PostApiV1HrmsInventorySuppliersBody,
  GetApiV1HrmsInventorySuppliersParams,
  PostApiV1HrmsInventorySubAssetTypesBody,
  GetApiV1HrmsInventorySubAssetTypesParams,
  PostApiV1HrmsInventoryAssignAssetTypeSupplierBody,
  GetApiV1HrmsInventoryAssignAssetTypeSupplierParams,
  PostApiV1HrmsInventoryScheduleMasterBody,
  GetApiV1HrmsInventoryScheduleMasterParams,
  PostApiV1HrmsInventoryAssignScheduleInventoryBody,
  GetApiV1HrmsInventoryAssignScheduleInventoryParams,
  PostApiV1HrmsInventoryScheduleInventoryReplacementsBody,
  GetApiV1HrmsInventoryScheduleInventoryReplacementsParams,
  PostApiV1HrmsInventoryScheduleSummaryBody,
  GetApiV1HrmsInventoryScheduleSummaryParams,
} from '@/domain/types/models/api.schemas'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import { successResponse } from '@/infrastructure/helpers/response'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import * as useCase from '@/application/useCase/hrms/inventory/inventoryUseCase'

// HRMS > Asset Management > Inventory (moved from crm-api). The body and query types come from api-docs/hrms.yaml (npm run orval).

type TListQuery = { page?: number; pageSize?: number; searchQuery?: string; sortDirection?: string; is_active?: number }

const parseQuery = (query: TListQuery) => ({
  page: Number(query.page ?? 1) || 1,
  pageSize: Number(query.pageSize ?? 10) || 10,
  searchQuery: query.searchQuery ?? '',
  sortDirection: query.sortDirection ?? '',
  is_active: query.is_active === undefined ? '' : String(query.is_active),
})

type TCrudUseCases<B> = {
  create: (body: B, t: Transaction) => Promise<unknown>
  edit: (id: number, body: B, t: Transaction) => Promise<unknown>
  list: (page: number, pageSize: number, searchQuery: string, sortDirection: string, isActive: string, t: Transaction) => Promise<unknown>
  getById: (id: number, t: Transaction) => Promise<unknown>
  remove: (id: number, t: Transaction) => Promise<unknown>
}

const send = async (res: Response, next: NextFunction, work: (t: Transaction) => Promise<unknown>) => {
  try {
    successResponse(res, StatusCodes.OK, await MySQLCommonRepository.wrapInWorkUnitCtx(work))
  } catch (error) {
    next(error)
  }
}

const crud = <B, Q extends TListQuery>(u: TCrudUseCases<B>) => ({
  create: (req: Request<ParamsDictionary, unknown, B>, res: Response, next: NextFunction) => send(res, next, (t) => u.create(req.body, t)),
  edit: (req: Request<ParamsDictionary, unknown, B>, res: Response, next: NextFunction) => send(res, next, (t) => u.edit(Number(req.params.id), req.body, t)),
  list: (req: Request<ParamsDictionary, unknown, unknown, Q & ParsedQs>, res: Response, next: NextFunction) => {
    const q = parseQuery(req.query)
    return send(res, next, (t) => u.list(q.page, q.pageSize, q.searchQuery, q.sortDirection, q.is_active, t))
  },
  getById: (req: Request, res: Response, next: NextFunction) => send(res, next, (t) => u.getById(Number(req.params.id), t)),
  remove: (req: Request, res: Response, next: NextFunction) => send(res, next, (t) => u.remove(Number(req.params.id), t)),
})

const inventoryAssetType = crud<PostApiV1HrmsInventoryAssetTypesBody, GetApiV1HrmsInventoryAssetTypesParams>({
  create: useCase.inventoryAssetTypeCreateUseCase,
  edit: useCase.inventoryAssetTypeEditUseCase,
  list: useCase.inventoryAssetTypeListUseCase,
  getById: useCase.inventoryAssetTypeGetByIdUseCase,
  remove: useCase.inventoryAssetTypeDeleteUseCase,
})
export const inventoryAssetTypeCreateController = inventoryAssetType.create
export const inventoryAssetTypeEditController = inventoryAssetType.edit
export const inventoryAssetTypeListController = inventoryAssetType.list
export const inventoryAssetTypeGetByIdController = inventoryAssetType.getById
export const inventoryAssetTypeDeleteController = inventoryAssetType.remove

const inventorySupplier = crud<PostApiV1HrmsInventorySuppliersBody, GetApiV1HrmsInventorySuppliersParams>({
  create: useCase.inventorySupplierCreateUseCase,
  edit: useCase.inventorySupplierEditUseCase,
  list: useCase.inventorySupplierListUseCase,
  getById: useCase.inventorySupplierGetByIdUseCase,
  remove: useCase.inventorySupplierDeleteUseCase,
})
export const inventorySupplierCreateController = inventorySupplier.create
export const inventorySupplierEditController = inventorySupplier.edit
export const inventorySupplierListController = inventorySupplier.list
export const inventorySupplierGetByIdController = inventorySupplier.getById
export const inventorySupplierDeleteController = inventorySupplier.remove

const inventorySubAssetType = crud<PostApiV1HrmsInventorySubAssetTypesBody, GetApiV1HrmsInventorySubAssetTypesParams>({
  create: useCase.inventorySubAssetTypeCreateUseCase,
  edit: useCase.inventorySubAssetTypeEditUseCase,
  list: useCase.inventorySubAssetTypeListUseCase,
  getById: useCase.inventorySubAssetTypeGetByIdUseCase,
  remove: useCase.inventorySubAssetTypeDeleteUseCase,
})
export const inventorySubAssetTypeCreateController = inventorySubAssetType.create
export const inventorySubAssetTypeEditController = inventorySubAssetType.edit
export const inventorySubAssetTypeListController = inventorySubAssetType.list
export const inventorySubAssetTypeGetByIdController = inventorySubAssetType.getById
export const inventorySubAssetTypeDeleteController = inventorySubAssetType.remove

const assignAssetTypeSupplier = crud<PostApiV1HrmsInventoryAssignAssetTypeSupplierBody, GetApiV1HrmsInventoryAssignAssetTypeSupplierParams>({
  create: useCase.assignAssetTypeSupplierCreateUseCase,
  edit: useCase.assignAssetTypeSupplierEditUseCase,
  list: useCase.assignAssetTypeSupplierListUseCase,
  getById: useCase.assignAssetTypeSupplierGetByIdUseCase,
  remove: useCase.assignAssetTypeSupplierDeleteUseCase,
})
export const assignAssetTypeSupplierCreateController = assignAssetTypeSupplier.create
export const assignAssetTypeSupplierEditController = assignAssetTypeSupplier.edit
export const assignAssetTypeSupplierListController = assignAssetTypeSupplier.list
export const assignAssetTypeSupplierGetByIdController = assignAssetTypeSupplier.getById
export const assignAssetTypeSupplierDeleteController = assignAssetTypeSupplier.remove

const scheduleMaster = crud<PostApiV1HrmsInventoryScheduleMasterBody, GetApiV1HrmsInventoryScheduleMasterParams>({
  create: useCase.scheduleMasterCreateUseCase,
  edit: useCase.scheduleMasterEditUseCase,
  list: useCase.scheduleMasterListUseCase,
  getById: useCase.scheduleMasterGetByIdUseCase,
  remove: useCase.scheduleMasterDeleteUseCase,
})
export const scheduleMasterCreateController = scheduleMaster.create
export const scheduleMasterEditController = scheduleMaster.edit
export const scheduleMasterListController = scheduleMaster.list
export const scheduleMasterGetByIdController = scheduleMaster.getById
export const scheduleMasterDeleteController = scheduleMaster.remove

const assignScheduleInventory = crud<PostApiV1HrmsInventoryAssignScheduleInventoryBody, GetApiV1HrmsInventoryAssignScheduleInventoryParams>({
  create: useCase.assignScheduleInventoryCreateUseCase,
  edit: useCase.assignScheduleInventoryEditUseCase,
  list: useCase.assignScheduleInventoryListUseCase,
  getById: useCase.assignScheduleInventoryGetByIdUseCase,
  remove: useCase.assignScheduleInventoryDeleteUseCase,
})
export const assignScheduleInventoryCreateController = assignScheduleInventory.create
export const assignScheduleInventoryEditController = assignScheduleInventory.edit
export const assignScheduleInventoryListController = assignScheduleInventory.list
export const assignScheduleInventoryGetByIdController = assignScheduleInventory.getById
export const assignScheduleInventoryDeleteController = assignScheduleInventory.remove

const scheduleInventoryReplacement = crud<PostApiV1HrmsInventoryScheduleInventoryReplacementsBody, GetApiV1HrmsInventoryScheduleInventoryReplacementsParams>({
  create: useCase.scheduleInventoryReplacementCreateUseCase,
  edit: useCase.scheduleInventoryReplacementEditUseCase,
  list: useCase.scheduleInventoryReplacementListUseCase,
  getById: useCase.scheduleInventoryReplacementGetByIdUseCase,
  remove: useCase.scheduleInventoryReplacementDeleteUseCase,
})
export const scheduleInventoryReplacementCreateController = scheduleInventoryReplacement.create
export const scheduleInventoryReplacementEditController = scheduleInventoryReplacement.edit
export const scheduleInventoryReplacementListController = scheduleInventoryReplacement.list
export const scheduleInventoryReplacementGetByIdController = scheduleInventoryReplacement.getById
export const scheduleInventoryReplacementDeleteController = scheduleInventoryReplacement.remove

const scheduleSummary = crud<PostApiV1HrmsInventoryScheduleSummaryBody, GetApiV1HrmsInventoryScheduleSummaryParams>({
  create: useCase.scheduleSummaryCreateUseCase,
  edit: useCase.scheduleSummaryEditUseCase,
  list: useCase.scheduleSummaryListUseCase,
  getById: useCase.scheduleSummaryGetByIdUseCase,
  remove: useCase.scheduleSummaryDeleteUseCase,
})
export const scheduleSummaryCreateController = scheduleSummary.create
export const scheduleSummaryEditController = scheduleSummary.edit
export const scheduleSummaryListController = scheduleSummary.list
export const scheduleSummaryGetByIdController = scheduleSummary.getById
export const scheduleSummaryDeleteController = scheduleSummary.remove

// lists of one parent
export const inventorySubAssetTypeListByAssetTypeController = (req: Request, res: Response, next: NextFunction) =>
  send(res, next, (t) => useCase.inventorySubAssetTypeListByAssetTypeUseCase(Number(req.params.asset_type_id), t))
export const inventorySuppliersByAssetTypeController = (req: Request, res: Response, next: NextFunction) =>
  send(res, next, (t) => useCase.inventorySuppliersByAssetTypeUseCase(Number(req.params.asset_type_id), t))
export const assignScheduleInventoryEmployeesByScheduleController = (req: Request, res: Response, next: NextFunction) =>
  send(res, next, (t) => useCase.assignScheduleInventoryEmployeesByScheduleUseCase(Number(req.params.schedule_master_id), t))
