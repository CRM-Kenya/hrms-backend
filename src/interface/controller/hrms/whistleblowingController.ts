import { NextFunction, Request, Response } from 'express'
import { ParamsDictionary } from 'express-serve-static-core'
import { ParsedQs } from 'qs'
import {
  GetApiV1HrmsWhistleblowingHandlersParams,
  GetApiV1HrmsWhistleblowingReportsParams,
  PostApiV1HrmsMyWhistleblowingReportsBody,
  PostApiV1HrmsMyWhistleblowingTrackBody,
  PostApiV1HrmsWhistleblowingHandlersBody,
  PostApiV1HrmsWhistleblowingReportsIdActionsBody,
  PutApiV1HrmsWhistleblowingActionsIdBody,
  PutApiV1HrmsWhistleblowingReportsIdBody,
} from '@/domain/types/models/api.schemas'
import * as wb from '@/application/useCase/hrms/whistleblowingUseCase'
import { MySqlHrNotificationRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlHrNotificationRepository'
import { MySqlWhistleblowingRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlWhistleblowingRepository'
import { queryNumber, runLeaveUseCase } from './leaveDeps'

const deps = { wbRepo: MySqlWhistleblowingRepository, notificationRepo: MySqlHrNotificationRepository }
const actorOf = (req: Pick<Request, 'user'>) => Number(req.user?.employee_id)
const idOf = (req: Pick<Request, 'params'>) => Number(req.params.id)
const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : undefined)

type TReq<B = unknown, Q = ParsedQs> = Request<ParamsDictionary, unknown, B, Q>
const run =
  <B = unknown, Q = ParsedQs>(work: (req: TReq<B, Q>, t: Parameters<Parameters<typeof runLeaveUseCase>[2]>[0]) => Promise<unknown>) =>
  (req: TReq<B, Q>, res: Response, next: NextFunction) =>
    runLeaveUseCase(res, next, (t) => work(req, t))

export const myWhistleblowingAccess = run((req, t) => wb.wbAccessUseCase(deps, actorOf(req), t))
export const myWhistleblowingSubmit = run<PostApiV1HrmsMyWhistleblowingReportsBody>((req, t) => wb.wbSubmitUseCase(deps, actorOf(req), req.body, t))
export const myWhistleblowingReports = run((req, t) => wb.wbMyReportsUseCase(deps, actorOf(req), t))
export const myWhistleblowingTrack = run<PostApiV1HrmsMyWhistleblowingTrackBody>((req, t) => wb.wbTrackUseCase(deps, req.body, t))

export const whistleblowingSummary = run((req, t) => wb.wbSummaryUseCase(deps, actorOf(req), t))
export const whistleblowingReportList = run<unknown, Partial<GetApiV1HrmsWhistleblowingReportsParams>>((req, t) =>
  wb.wbReportListUseCase(
    deps,
    actorOf(req),
    {
      page: queryNumber(req.query.page) ?? 1,
      pageSize: queryNumber(req.query.pageSize) ?? 10,
      search: text(req.query.search),
      status: text(req.query.status),
      category: text(req.query.category),
      priority: text(req.query.priority),
    },
    t,
  ),
)
export const whistleblowingReportGet = run((req, t) => wb.wbReportGetUseCase(deps, actorOf(req), idOf(req), t))
export const whistleblowingReportUpdate = run<PutApiV1HrmsWhistleblowingReportsIdBody>((req, t) => wb.wbReportUpdateUseCase(deps, actorOf(req), idOf(req), req.body, t))
export const whistleblowingActionAdd = run<PostApiV1HrmsWhistleblowingReportsIdActionsBody>((req, t) => wb.wbActionAddUseCase(deps, actorOf(req), idOf(req), req.body, t))
export const whistleblowingActionUpdate = run<PutApiV1HrmsWhistleblowingActionsIdBody>((req, t) => wb.wbActionUpdateUseCase(deps, actorOf(req), idOf(req), req.body, t))

export const whistleblowingHandlerList = run<unknown, Partial<GetApiV1HrmsWhistleblowingHandlersParams>>((req, t) =>
  wb.wbHandlerListUseCase(deps, { page: queryNumber(req.query.page) ?? 1, pageSize: queryNumber(req.query.pageSize) ?? 10 }, t),
)
export const whistleblowingHandlerAdd = run<PostApiV1HrmsWhistleblowingHandlersBody>((req, t) => wb.wbHandlerAddUseCase(deps, req.body, actorOf(req), t))
export const whistleblowingHandlerRemove = run((req, t) => wb.wbHandlerRemoveUseCase(deps, idOf(req), actorOf(req), t))
