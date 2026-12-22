import { NextFunction, Request, Response } from 'express'
import {
  contractRequestCancelUseCase,
  contractRequestCreateUseCase,
  contractRequestDecisionUseCase,
  contractRequestGetUseCase,
  contractRequestListUseCase,
  contractRequestSettingsGetUseCase,
  contractRequestSettingsSaveUseCase,
} from '@/application/useCase/hrms/contractRequestUseCase'
import { queryNumber, runLeaveUseCase } from './leaveDeps'

const actorOf = (req: Request) => Number(req.user?.employee_id)
const idOf = (req: Request) => Number(req.params.id)
const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : undefined)

export const contractRequestListController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) =>
    contractRequestListUseCase(
      {
        page: queryNumber(req.query.page) ?? 1,
        pageSize: queryNumber(req.query.pageSize) ?? 10,
        search: text(req.query.search),
        status: text(req.query.status),
        type: text(req.query.type),
      },
      t,
    ),
  )

export const contractRequestGetController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => contractRequestGetUseCase(idOf(req), t))

export const contractRequestCreateController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => contractRequestCreateUseCase(req.body, actorOf(req), t))

export const contractRequestDecisionController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => contractRequestDecisionUseCase(idOf(req), req.body, actorOf(req), t))

export const contractRequestCancelController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => contractRequestCancelUseCase(idOf(req), actorOf(req), t))

export const contractRequestSettingsGetController = (_req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => contractRequestSettingsGetUseCase(t))

export const contractRequestSettingsSaveController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => contractRequestSettingsSaveUseCase(req.body, actorOf(req), t))
