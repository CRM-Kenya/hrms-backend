import { NextFunction, Request, Response } from 'express'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import { MySqlRedeploymentRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlRedeploymentRepository'
import { successResponse } from '@/infrastructure/helpers/response'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import {
  loadRedeploymentSettings,
  redeploymentBulkTemplateUseCase,
  redeploymentBulkUploadUseCase,
  saveRedeploymentSettings,
} from '@/application/useCase/hrms/redeploymentUseCase'
import {
  myRedeploymentCancelUseCase,
  myRedeploymentCreateUseCase,
  myRedeploymentsUseCase,
  redeploymentCancelUseCase,
  redeploymentDecisionUseCase,
  redeploymentGetUseCase,
  redeploymentListUseCase,
  redeploymentOptionsUseCase,
} from '@/application/useCase/hrms/redeploymentRequestUseCase'
import { queryNumber, runLeaveUseCase } from './leaveDeps'

export const redeploymentSettingsGetController = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx((transaction) => loadRedeploymentSettings(MySqlRedeploymentRepository, transaction))
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const redeploymentSettingsSaveController = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx((transaction) =>
      saveRedeploymentSettings(req.body, req.user?.employee_id, MySqlRedeploymentRepository, transaction),
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const redeploymentBulkTemplateController = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const { fileName, content } = redeploymentBulkTemplateUseCase()
    res.setHeader('Content-Type', 'text/csv; charset=utf-8')
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`)
    res.status(StatusCodes.OK).send(content)
  } catch (error) {
    next(error)
  }
}

export const redeploymentBulkUploadController = async (req: Request, res: Response, next: NextFunction) => {
  const dryRun = ['1', 'true'].includes(String(req.query.dry_run ?? '').toLowerCase())
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx((transaction) =>
      redeploymentBulkUploadUseCase(req.file, { dryRun, userId: Number(req.user?.employee_id) }, MySqlRedeploymentRepository, transaction),
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

/* ------------------------- requests (Self Service and HR) ------------------------- */

const actorOf = (req: Request) => Number(req.user?.employee_id)
const idOf = (req: Request) => Number(req.params.id)
const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : undefined)

export const redeploymentOptionsController = (_req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => redeploymentOptionsUseCase(t))

export const myRedeploymentsController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => myRedeploymentsUseCase(actorOf(req), t))

export const myRedeploymentCreateController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => myRedeploymentCreateUseCase(req.body, actorOf(req), t))

export const myRedeploymentCancelController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => myRedeploymentCancelUseCase(idOf(req), actorOf(req), t))

export const redeploymentListController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) =>
    redeploymentListUseCase(
      {
        page: queryNumber(req.query.page) ?? 1,
        pageSize: queryNumber(req.query.pageSize) ?? 10,
        search: text(req.query.search),
        status: text(req.query.status),
        scope: text(req.query.scope),
      },
      t,
    ),
  )

export const redeploymentGetController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => redeploymentGetUseCase(idOf(req), actorOf(req), t))

export const redeploymentDecisionController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => redeploymentDecisionUseCase(idOf(req), req.body, actorOf(req), t))

export const redeploymentCancelController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => redeploymentCancelUseCase(idOf(req), actorOf(req), t))
