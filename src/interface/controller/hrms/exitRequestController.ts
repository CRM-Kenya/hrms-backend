import { ParamsDictionary } from 'express-serve-static-core'
import { ParsedQs } from 'qs'
import {
  GetApiV1HrmsExitExpiringContractsParams,
  GetApiV1HrmsExitHistoryParams,
  GetApiV1HrmsExitOverviewParams,
  GetApiV1HrmsExitRequestsParams,
  PostApiV1HrmsExitRequestsBody,
  PostApiV1HrmsExitRequestsIdDecisionBody,
  PostApiV1HrmsExitRequestsIdExitEmployeeBody,
  PutApiV1HrmsExitRequestsIdLastWorkingDayBody,
} from '@/domain/types/models/api.schemas'
import { NextFunction, Request, Response } from 'express'
import {
  exitEmployeeUseCase,
  exitFinancialStatementUseCase,
  exitHistoryUseCase,
  exitMastersUseCase,
  exitOverviewUseCase,
  exitRequestCancelUseCase,
  exitRequestCreateUseCase,
  exitRequestDecisionUseCase,
  exitRequestLastWorkingDayUseCase,
  exitRequestListUseCase,
  exitRequestNudgeUseCase,
  expiringContractsUseCase,
  getExitRequestUseCase,
  TExitDeps,
} from '@/application/useCase/hrms/exitRequestUseCase'
import { MySqlExitRequestRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlExitRequestRepository'
import { MySqlApprovalRequestRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlApprovalRequestRepository'
import { MySqlHrNotificationRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlHrNotificationRepository'
import { queryNumber, runLeaveUseCase } from './leaveDeps'

// a request whose body and query are typed by the handler (helpers read any of them)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type TAnyReq = Request<ParamsDictionary, any, any, any>

/** Repositories used by the exit management use cases */
export const exitDeps: TExitDeps = {
  exitRepo: MySqlExitRequestRepository,
  approvalRepo: MySqlApprovalRequestRepository,
  notificationRepo: MySqlHrNotificationRepository,
}

const actorOf = (req: TAnyReq) => Number(req.user?.employee_id)
const idOf = (req: TAnyReq) => Number(req.params.id)
const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : undefined)
const paging = (req: TAnyReq) => ({ page: queryNumber(req.query.page) ?? 1, pageSize: queryNumber(req.query.pageSize) ?? 10, search: text(req.query.search) })

export const exitOverviewController = (req: Request<ParamsDictionary, unknown, unknown, GetApiV1HrmsExitOverviewParams>, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => exitOverviewUseCase({ from: text(req.query.from), to: text(req.query.to) }, exitDeps, t))

export const exitMastersController = (_req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => exitMastersUseCase(exitDeps, t))

export const exitRequestListController = (req: Request<ParamsDictionary, unknown, unknown, GetApiV1HrmsExitRequestsParams>, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) =>
    exitRequestListUseCase({ ...paging(req), status: text(req.query.status), scope: text(req.query.scope) }, exitDeps, t),
  )

export const exitRequestCreateController = (req: Request<ParamsDictionary, unknown, PostApiV1HrmsExitRequestsBody, ParsedQs>, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => exitRequestCreateUseCase(req.body, actorOf(req), exitDeps, t))

export const getExitRequestController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => getExitRequestUseCase(idOf(req), actorOf(req), exitDeps, t))

export const exitRequestDecisionController = (req: Request<ParamsDictionary, unknown, PostApiV1HrmsExitRequestsIdDecisionBody, ParsedQs>, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => exitRequestDecisionUseCase(idOf(req), req.body, actorOf(req), exitDeps, t))

export const exitRequestNudgeController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => exitRequestNudgeUseCase(idOf(req), actorOf(req), exitDeps, t))

export const exitRequestLastWorkingDayController = (req: Request<ParamsDictionary, unknown, PutApiV1HrmsExitRequestsIdLastWorkingDayBody, ParsedQs>, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => exitRequestLastWorkingDayUseCase(idOf(req), req.body, actorOf(req), exitDeps, t))

export const exitRequestCancelController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => exitRequestCancelUseCase(idOf(req), actorOf(req), exitDeps, t))

export const exitEmployeeController = (req: Request<ParamsDictionary, unknown, PostApiV1HrmsExitRequestsIdExitEmployeeBody, ParsedQs>, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => exitEmployeeUseCase(idOf(req), req.body, actorOf(req), exitDeps, t))

export const exitFinancialStatementController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => exitFinancialStatementUseCase(idOf(req), exitDeps, t))

export const exitHistoryController = (req: Request<ParamsDictionary, unknown, unknown, GetApiV1HrmsExitHistoryParams>, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => exitHistoryUseCase({ ...paging(req), from: text(req.query.from), to: text(req.query.to) }, exitDeps, t))

export const expiringContractsController = (req: Request<ParamsDictionary, unknown, unknown, GetApiV1HrmsExitExpiringContractsParams>, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => expiringContractsUseCase({ ...paging(req), days: queryNumber(req.query.days) }, exitDeps, t))
