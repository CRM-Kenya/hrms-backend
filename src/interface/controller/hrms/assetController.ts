import { NextFunction, Request, Response } from 'express'
import * as asset from '@/application/useCase/hrms/assetUseCase'
import { queryNumber, runLeaveUseCase } from './leaveDeps'

const actorOf = (req: Request) => Number(req.user?.employee_id)
const idOf = (req: Request) => Number(req.params.id)
const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : undefined)

const handle =
  (work: (req: Request, t: Parameters<Parameters<typeof runLeaveUseCase>[2]>[0]) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) =>
    runLeaveUseCase(res, next, (t) => work(req, t))

export const assetSummary = handle((_req, t) => asset.assetSummaryUseCase(t))
export const myAssets = handle((req, t) => asset.employeeAssetsUseCase(actorOf(req), t))
export const employeeAssets = handle((req, t) => asset.employeeAssetsUseCase(Number(req.params.employee_id), t))

export const categoryList = handle((_req, t) => asset.assetCategoryListUseCase(t))
export const categoryCreate = handle((req, t) => asset.assetCategorySaveUseCase(null, req.body, actorOf(req), t))
export const categoryEdit = handle((req, t) => asset.assetCategorySaveUseCase(idOf(req), req.body, actorOf(req), t))
export const categoryDelete = handle((req, t) => asset.assetCategoryDeleteUseCase(idOf(req), t))

export const assetList = handle((req, t) =>
  asset.assetListUseCase(
    {
      q: text(req.query.q),
      status: text(req.query.status),
      category_id: queryNumber(req.query.category_id),
      employee_id: queryNumber(req.query.employee_id),
      page: queryNumber(req.query.page) ?? 1,
      pageSize: queryNumber(req.query.pageSize) ?? 20,
    },
    t,
  ),
)
export const assetCreate = handle((req, t) => asset.assetSaveUseCase(null, req.body, actorOf(req), t))
export const assetEdit = handle((req, t) => asset.assetSaveUseCase(idOf(req), req.body, actorOf(req), t))
export const assetDelete = handle((req, t) => asset.assetDeleteUseCase(idOf(req), t))
export const assetIssue = handle((req, t) => asset.assetIssueUseCase(idOf(req), req.body, actorOf(req), t))
export const assetReturn = handle((req, t) => asset.assetReturnUseCase(idOf(req), req.body, actorOf(req), t))
export const assetHistory = handle((req, t) => asset.assetHistoryUseCase(idOf(req), t))
