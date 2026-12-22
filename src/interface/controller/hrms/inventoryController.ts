import { NextFunction, Request, Response } from 'express'
import { ParamsDictionary } from 'express-serve-static-core'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import { successResponse } from '@/infrastructure/helpers/response'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import * as useCase from '@/application/useCase/hrms/inventory/inventoryUseCase'

const parseQuery = (req: Request) => ({
  page: parseInt((req.query.page as string) || '1'),
  pageSize: parseInt((req.query.pageSize as string) || '10'),
  searchQuery: (req.query.searchQuery as string) || '',
  sortDirection: (req.query.sortDirection as string) || '',
  is_active: (req.query.is_active as string) || '',
})

const crud = (create: any, edit: any, list: any, getById: any, del: any) => ({
  create: async (req: Request<ParamsDictionary, null, any>, res: Response, next: NextFunction) => {
    try {
      const result = await MySQLCommonRepository.wrapInWorkUnitCtx((t) => create(req.body, t))
      successResponse(res, StatusCodes.OK, result)
    } catch (e) { next(e) }
  },
  edit: async (req: Request<ParamsDictionary, null, any>, res: Response, next: NextFunction) => {
    try {
      const id = Number(req.params.id)
      const result = await MySQLCommonRepository.wrapInWorkUnitCtx((t) => edit(id, req.body, t))
      successResponse(res, StatusCodes.OK, result)
    } catch (e) { next(e) }
  },
  list: async (req: Request, res: Response, next: NextFunction, extra?: (q: any) => any) => {
    try {
      const q = parseQuery(req)
      const result = await MySQLCommonRepository.wrapInWorkUnitCtx((t) =>
        list(q.page, q.pageSize, q.searchQuery, q.sortDirection, extra ? extra(q) : q.is_active, t))
      successResponse(res, StatusCodes.OK, result)
    } catch (e) { next(e) }
  },
  getById: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = Number(req.params.id)
      const result = await MySQLCommonRepository.wrapInWorkUnitCtx((t) => getById(id, t))
      successResponse(res, StatusCodes.OK, result)
    } catch (e) { next(e) }
  },
  delete: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = Number(req.params.id)
      const result = await MySQLCommonRepository.wrapInWorkUnitCtx((t) => del(id, t))
      successResponse(res, StatusCodes.OK, result)
    } catch (e) { next(e) }
  },
})

export const inventoryAssetTypeCreateController = crud(useCase.inventoryAssetTypeCreateUseCase, useCase.inventoryAssetTypeEditUseCase, useCase.inventoryAssetTypeListUseCase, useCase.inventoryAssetTypeGetByIdUseCase, useCase.inventoryAssetTypeDeleteUseCase).create
export const inventoryAssetTypeEditController = crud(useCase.inventoryAssetTypeCreateUseCase, useCase.inventoryAssetTypeEditUseCase, useCase.inventoryAssetTypeListUseCase, useCase.inventoryAssetTypeGetByIdUseCase, useCase.inventoryAssetTypeDeleteUseCase).edit
export const inventoryAssetTypeListController = (req: Request, res: Response, next: NextFunction) =>
  crud(useCase.inventoryAssetTypeCreateUseCase, useCase.inventoryAssetTypeEditUseCase, useCase.inventoryAssetTypeListUseCase, useCase.inventoryAssetTypeGetByIdUseCase, useCase.inventoryAssetTypeDeleteUseCase).list(req, res, next)
export const inventoryAssetTypeGetByIdController = crud(useCase.inventoryAssetTypeCreateUseCase, useCase.inventoryAssetTypeEditUseCase, useCase.inventoryAssetTypeListUseCase, useCase.inventoryAssetTypeGetByIdUseCase, useCase.inventoryAssetTypeDeleteUseCase).getById
export const inventoryAssetTypeDeleteController = crud(useCase.inventoryAssetTypeCreateUseCase, useCase.inventoryAssetTypeEditUseCase, useCase.inventoryAssetTypeListUseCase, useCase.inventoryAssetTypeGetByIdUseCase, useCase.inventoryAssetTypeDeleteUseCase).delete

export const inventorySupplierCreateController = crud(useCase.inventorySupplierCreateUseCase, useCase.inventorySupplierEditUseCase, useCase.inventorySupplierListUseCase, useCase.inventorySupplierGetByIdUseCase, useCase.inventorySupplierDeleteUseCase).create
export const inventorySupplierEditController = crud(useCase.inventorySupplierCreateUseCase, useCase.inventorySupplierEditUseCase, useCase.inventorySupplierListUseCase, useCase.inventorySupplierGetByIdUseCase, useCase.inventorySupplierDeleteUseCase).edit
export const inventorySupplierListController = (req: Request, res: Response, next: NextFunction) =>
  crud(useCase.inventorySupplierCreateUseCase, useCase.inventorySupplierEditUseCase, useCase.inventorySupplierListUseCase, useCase.inventorySupplierGetByIdUseCase, useCase.inventorySupplierDeleteUseCase).list(req, res, next)
export const inventorySupplierGetByIdController = crud(useCase.inventorySupplierCreateUseCase, useCase.inventorySupplierEditUseCase, useCase.inventorySupplierListUseCase, useCase.inventorySupplierGetByIdUseCase, useCase.inventorySupplierDeleteUseCase).getById
export const inventorySupplierDeleteController = crud(useCase.inventorySupplierCreateUseCase, useCase.inventorySupplierEditUseCase, useCase.inventorySupplierListUseCase, useCase.inventorySupplierGetByIdUseCase, useCase.inventorySupplierDeleteUseCase).delete

export const inventorySubAssetTypeCreateController = crud(useCase.inventorySubAssetTypeCreateUseCase, useCase.inventorySubAssetTypeEditUseCase, useCase.inventorySubAssetTypeListUseCase, useCase.inventorySubAssetTypeGetByIdUseCase, useCase.inventorySubAssetTypeDeleteUseCase).create
export const inventorySubAssetTypeEditController = crud(useCase.inventorySubAssetTypeCreateUseCase, useCase.inventorySubAssetTypeEditUseCase, useCase.inventorySubAssetTypeListUseCase, useCase.inventorySubAssetTypeGetByIdUseCase, useCase.inventorySubAssetTypeDeleteUseCase).edit
export const inventorySubAssetTypeListController = (req: Request, res: Response, next: NextFunction) =>
  crud(useCase.inventorySubAssetTypeCreateUseCase, useCase.inventorySubAssetTypeEditUseCase, useCase.inventorySubAssetTypeListUseCase, useCase.inventorySubAssetTypeGetByIdUseCase, useCase.inventorySubAssetTypeDeleteUseCase).list(req, res, next)
export const inventorySubAssetTypeListByAssetTypeController = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const assetTypeId = Number(req.params.asset_type_id)
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx((t) => useCase.inventorySubAssetTypeListByAssetTypeUseCase(assetTypeId, t))
    successResponse(res, StatusCodes.OK, result)
  } catch (e) { next(e) }
}
export const inventorySubAssetTypeGetByIdController = crud(useCase.inventorySubAssetTypeCreateUseCase, useCase.inventorySubAssetTypeEditUseCase, useCase.inventorySubAssetTypeListUseCase, useCase.inventorySubAssetTypeGetByIdUseCase, useCase.inventorySubAssetTypeDeleteUseCase).getById
export const inventorySubAssetTypeDeleteController = crud(useCase.inventorySubAssetTypeCreateUseCase, useCase.inventorySubAssetTypeEditUseCase, useCase.inventorySubAssetTypeListUseCase, useCase.inventorySubAssetTypeGetByIdUseCase, useCase.inventorySubAssetTypeDeleteUseCase).delete

export const inventorySuppliersByAssetTypeController = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const assetTypeId = Number(req.params.asset_type_id)
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx((t) => useCase.inventorySuppliersByAssetTypeUseCase(assetTypeId, t))
    successResponse(res, StatusCodes.OK, result)
  } catch (e) { next(e) }
}

export const assignAssetTypeSupplierCreateController = crud(useCase.assignAssetTypeSupplierCreateUseCase, useCase.assignAssetTypeSupplierEditUseCase, useCase.assignAssetTypeSupplierListUseCase, useCase.assignAssetTypeSupplierGetByIdUseCase, useCase.assignAssetTypeSupplierDeleteUseCase).create
export const assignAssetTypeSupplierEditController = crud(useCase.assignAssetTypeSupplierCreateUseCase, useCase.assignAssetTypeSupplierEditUseCase, useCase.assignAssetTypeSupplierListUseCase, useCase.assignAssetTypeSupplierGetByIdUseCase, useCase.assignAssetTypeSupplierDeleteUseCase).edit
export const assignAssetTypeSupplierListController = (req: Request, res: Response, next: NextFunction) =>
  crud(useCase.assignAssetTypeSupplierCreateUseCase, useCase.assignAssetTypeSupplierEditUseCase, useCase.assignAssetTypeSupplierListUseCase, useCase.assignAssetTypeSupplierGetByIdUseCase, useCase.assignAssetTypeSupplierDeleteUseCase).list(req, res, next)
export const assignAssetTypeSupplierGetByIdController = crud(useCase.assignAssetTypeSupplierCreateUseCase, useCase.assignAssetTypeSupplierEditUseCase, useCase.assignAssetTypeSupplierListUseCase, useCase.assignAssetTypeSupplierGetByIdUseCase, useCase.assignAssetTypeSupplierDeleteUseCase).getById
export const assignAssetTypeSupplierDeleteController = crud(useCase.assignAssetTypeSupplierCreateUseCase, useCase.assignAssetTypeSupplierEditUseCase, useCase.assignAssetTypeSupplierListUseCase, useCase.assignAssetTypeSupplierGetByIdUseCase, useCase.assignAssetTypeSupplierDeleteUseCase).delete

export const scheduleMasterCreateController = crud(useCase.scheduleMasterCreateUseCase, useCase.scheduleMasterEditUseCase, useCase.scheduleMasterListUseCase, useCase.scheduleMasterGetByIdUseCase, useCase.scheduleMasterDeleteUseCase).create
export const scheduleMasterEditController = crud(useCase.scheduleMasterCreateUseCase, useCase.scheduleMasterEditUseCase, useCase.scheduleMasterListUseCase, useCase.scheduleMasterGetByIdUseCase, useCase.scheduleMasterDeleteUseCase).edit
export const scheduleMasterListController = (req: Request, res: Response, next: NextFunction) =>
  crud(useCase.scheduleMasterCreateUseCase, useCase.scheduleMasterEditUseCase, useCase.scheduleMasterListUseCase, useCase.scheduleMasterGetByIdUseCase, useCase.scheduleMasterDeleteUseCase).list(req, res, next)
export const scheduleMasterGetByIdController = crud(useCase.scheduleMasterCreateUseCase, useCase.scheduleMasterEditUseCase, useCase.scheduleMasterListUseCase, useCase.scheduleMasterGetByIdUseCase, useCase.scheduleMasterDeleteUseCase).getById
export const scheduleMasterDeleteController = crud(useCase.scheduleMasterCreateUseCase, useCase.scheduleMasterEditUseCase, useCase.scheduleMasterListUseCase, useCase.scheduleMasterGetByIdUseCase, useCase.scheduleMasterDeleteUseCase).delete

export const assignScheduleInventoryCreateController = crud(useCase.assignScheduleInventoryCreateUseCase, useCase.assignScheduleInventoryEditUseCase, useCase.assignScheduleInventoryListUseCase, useCase.assignScheduleInventoryGetByIdUseCase, useCase.assignScheduleInventoryDeleteUseCase).create
export const assignScheduleInventoryEditController = crud(useCase.assignScheduleInventoryCreateUseCase, useCase.assignScheduleInventoryEditUseCase, useCase.assignScheduleInventoryListUseCase, useCase.assignScheduleInventoryGetByIdUseCase, useCase.assignScheduleInventoryDeleteUseCase).edit
export const assignScheduleInventoryListController = (req: Request, res: Response, next: NextFunction) =>
  crud(useCase.assignScheduleInventoryCreateUseCase, useCase.assignScheduleInventoryEditUseCase, useCase.assignScheduleInventoryListUseCase, useCase.assignScheduleInventoryGetByIdUseCase, useCase.assignScheduleInventoryDeleteUseCase).list(req, res, next)
export const assignScheduleInventoryGetByIdController = crud(useCase.assignScheduleInventoryCreateUseCase, useCase.assignScheduleInventoryEditUseCase, useCase.assignScheduleInventoryListUseCase, useCase.assignScheduleInventoryGetByIdUseCase, useCase.assignScheduleInventoryDeleteUseCase).getById
export const assignScheduleInventoryDeleteController = crud(useCase.assignScheduleInventoryCreateUseCase, useCase.assignScheduleInventoryEditUseCase, useCase.assignScheduleInventoryListUseCase, useCase.assignScheduleInventoryGetByIdUseCase, useCase.assignScheduleInventoryDeleteUseCase).delete
export const assignScheduleInventoryEmployeesByScheduleController = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const scheduleMasterId = Number(req.params.schedule_master_id)
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx((t) =>
      useCase.assignScheduleInventoryEmployeesByScheduleUseCase(scheduleMasterId, t))
    successResponse(res, StatusCodes.OK, result)
  } catch (e) { next(e) }
}

export const scheduleInventoryReplacementCreateController = crud(useCase.scheduleInventoryReplacementCreateUseCase, useCase.scheduleInventoryReplacementEditUseCase, useCase.scheduleInventoryReplacementListUseCase, useCase.scheduleInventoryReplacementGetByIdUseCase, useCase.scheduleInventoryReplacementDeleteUseCase).create
export const scheduleInventoryReplacementEditController = crud(useCase.scheduleInventoryReplacementCreateUseCase, useCase.scheduleInventoryReplacementEditUseCase, useCase.scheduleInventoryReplacementListUseCase, useCase.scheduleInventoryReplacementGetByIdUseCase, useCase.scheduleInventoryReplacementDeleteUseCase).edit
export const scheduleInventoryReplacementListController = (req: Request, res: Response, next: NextFunction) =>
  crud(useCase.scheduleInventoryReplacementCreateUseCase, useCase.scheduleInventoryReplacementEditUseCase, useCase.scheduleInventoryReplacementListUseCase, useCase.scheduleInventoryReplacementGetByIdUseCase, useCase.scheduleInventoryReplacementDeleteUseCase).list(req, res, next)
export const scheduleInventoryReplacementGetByIdController = crud(useCase.scheduleInventoryReplacementCreateUseCase, useCase.scheduleInventoryReplacementEditUseCase, useCase.scheduleInventoryReplacementListUseCase, useCase.scheduleInventoryReplacementGetByIdUseCase, useCase.scheduleInventoryReplacementDeleteUseCase).getById
export const scheduleInventoryReplacementDeleteController = crud(useCase.scheduleInventoryReplacementCreateUseCase, useCase.scheduleInventoryReplacementEditUseCase, useCase.scheduleInventoryReplacementListUseCase, useCase.scheduleInventoryReplacementGetByIdUseCase, useCase.scheduleInventoryReplacementDeleteUseCase).delete

export const scheduleSummaryCreateController = crud(useCase.scheduleSummaryCreateUseCase, useCase.scheduleSummaryEditUseCase, useCase.scheduleSummaryListUseCase, useCase.scheduleSummaryGetByIdUseCase, useCase.scheduleSummaryDeleteUseCase).create
export const scheduleSummaryEditController = crud(useCase.scheduleSummaryCreateUseCase, useCase.scheduleSummaryEditUseCase, useCase.scheduleSummaryListUseCase, useCase.scheduleSummaryGetByIdUseCase, useCase.scheduleSummaryDeleteUseCase).edit
export const scheduleSummaryListController = (req: Request, res: Response, next: NextFunction) =>
  crud(useCase.scheduleSummaryCreateUseCase, useCase.scheduleSummaryEditUseCase, useCase.scheduleSummaryListUseCase, useCase.scheduleSummaryGetByIdUseCase, useCase.scheduleSummaryDeleteUseCase).list(req, res, next)
export const scheduleSummaryGetByIdController = crud(useCase.scheduleSummaryCreateUseCase, useCase.scheduleSummaryEditUseCase, useCase.scheduleSummaryListUseCase, useCase.scheduleSummaryGetByIdUseCase, useCase.scheduleSummaryDeleteUseCase).getById
export const scheduleSummaryDeleteController = crud(useCase.scheduleSummaryCreateUseCase, useCase.scheduleSummaryEditUseCase, useCase.scheduleSummaryListUseCase, useCase.scheduleSummaryGetByIdUseCase, useCase.scheduleSummaryDeleteUseCase).delete
