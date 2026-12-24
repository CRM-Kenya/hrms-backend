import { ParamsDictionary } from 'express-serve-static-core'
import { ParsedQs } from 'qs'
import {
  GetApiV1HrmsAssetsParams,
  PostApiV1HrmsAssetsBody,
  PostApiV1HrmsAssetsCategoriesBody,
  PostApiV1HrmsAssetsIdIssueBody,
  PostApiV1HrmsAssetsIdReturnBody,
  PutApiV1HrmsAssetsCategoriesIdBody,
  PutApiV1HrmsAssetsIdBody,
} from '@/domain/types/models/api.schemas'
import { NextFunction, Request, Response } from 'express'
import * as asset from '@/application/useCase/hrms/assetUseCase'
import { queryNumber, runLeaveUseCase } from './leaveDeps'

// a request whose body and query are typed by the handler (helpers read any of them)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type TAnyReq = Request<ParamsDictionary, any, any, any>

const actorOf = (req: TAnyReq) => Number(req.user?.employee_id)
const idOf = (req: TAnyReq) => Number(req.params.id)
const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : undefined)

const handle =
  <B = unknown, Q = ParsedQs>(work: (req: Request<ParamsDictionary, unknown, B, Q>, t: Parameters<Parameters<typeof runLeaveUseCase>[2]>[0]) => Promise<unknown>) =>
  (req: Request<ParamsDictionary, unknown, B, Q>, res: Response, next: NextFunction) =>
    runLeaveUseCase(res, next, (t) => work(req, t))

export const assetSummary = handle((_req, t) => asset.assetSummaryUseCase(t))
export const myAssets = handle((req, t) => asset.employeeAssetsUseCase(actorOf(req), t))
export const employeeAssets = handle((req, t) => asset.employeeAssetsUseCase(Number(req.params.employee_id), t))

export const categoryList = handle((_req, t) => asset.assetCategoryListUseCase(t))
export const categoryCreate = handle<PostApiV1HrmsAssetsCategoriesBody, ParsedQs>((req, t) => asset.assetCategorySaveUseCase(null, req.body, actorOf(req), t))
export const categoryEdit = handle<PutApiV1HrmsAssetsCategoriesIdBody, ParsedQs>((req, t) => asset.assetCategorySaveUseCase(idOf(req), req.body, actorOf(req), t))
export const categoryDelete = handle((req, t) => asset.assetCategoryDeleteUseCase(idOf(req), t))

export const assetList = handle<unknown, GetApiV1HrmsAssetsParams>((req, t) =>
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
export const assetCreate = handle<PostApiV1HrmsAssetsBody, ParsedQs>((req, t) => asset.assetSaveUseCase(null, req.body, actorOf(req), t))
export const assetEdit = handle<PutApiV1HrmsAssetsIdBody, ParsedQs>((req, t) => asset.assetSaveUseCase(idOf(req), req.body, actorOf(req), t))
export const assetDelete = handle((req, t) => asset.assetDeleteUseCase(idOf(req), t))
export const assetIssue = handle<PostApiV1HrmsAssetsIdIssueBody, ParsedQs>((req, t) => asset.assetIssueUseCase(idOf(req), req.body, actorOf(req), t))
export const assetReturn = handle<PostApiV1HrmsAssetsIdReturnBody, ParsedQs>((req, t) => asset.assetReturnUseCase(idOf(req), req.body, actorOf(req), t))
export const assetHistory = handle((req, t) => asset.assetHistoryUseCase(idOf(req), t))
