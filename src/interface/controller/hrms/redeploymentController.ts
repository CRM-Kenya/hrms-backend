import { ParamsDictionary } from 'express-serve-static-core'
import { ParsedQs } from 'qs'
import {
  GetApiV1HrmsHrisRedeploymentRequestsParams,
  PostApiV1HrmsHrisRedeploymentBulkUploadBody,
  PostApiV1HrmsHrisRedeploymentBulkUploadParams,
  PostApiV1HrmsHrisRedeploymentMyBody,
  PostApiV1HrmsHrisRedeploymentRequestsIdDecisionBody,
  PutApiV1HrmsHrisRedeploymentSettingsBody,
} from '@/domain/types/models/api.schemas'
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

// a request whose body and query are typed by the handler (helpers read any of them)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type TAnyReq = Request<ParamsDictionary, any, any, any>

export const redeploymentSettingsGetController = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx((transaction) => loadRedeploymentSettings(MySqlRedeploymentRepository, transaction))
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const redeploymentSettingsSaveController = async (req: Request<ParamsDictionary, unknown, PutApiV1HrmsHrisRedeploymentSettingsBody, ParsedQs>, res: Response, next: NextFunction) => {
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx((transaction) =>
      saveRedeploymentSettings(
        { ...req.body, intra_approval_workflow_id: req.body.intra_approval_workflow_id ?? null, inter_approval_workflow_id: req.body.inter_approval_workflow_id ?? null },
        req.user?.employee_id, MySqlRedeploymentRepository, transaction),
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

export const redeploymentBulkUploadController = async (req: Request<ParamsDictionary, unknown, PostApiV1HrmsHrisRedeploymentBulkUploadBody, PostApiV1HrmsHrisRedeploymentBulkUploadParams>, res: Response, next: NextFunction) => {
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

const actorOf = (req: TAnyReq) => Number(req.user?.employee_id)
const idOf = (req: TAnyReq) => Number(req.params.id)
const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : undefined)

export const redeploymentOptionsController = (_req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => redeploymentOptionsUseCase(t))

export const myRedeploymentsController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => myRedeploymentsUseCase(actorOf(req), t))

export const myRedeploymentCreateController = (req: Request<ParamsDictionary, unknown, PostApiV1HrmsHrisRedeploymentMyBody, ParsedQs>, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => myRedeploymentCreateUseCase(req.body, actorOf(req), t))

export const myRedeploymentCancelController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => myRedeploymentCancelUseCase(idOf(req), actorOf(req), t))

export const redeploymentListController = (req: Request<ParamsDictionary, unknown, unknown, GetApiV1HrmsHrisRedeploymentRequestsParams>, res: Response, next: NextFunction) =>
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

export const redeploymentDecisionController = (req: Request<ParamsDictionary, unknown, PostApiV1HrmsHrisRedeploymentRequestsIdDecisionBody, ParsedQs>, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => redeploymentDecisionUseCase(idOf(req), req.body, actorOf(req), t))

export const redeploymentCancelController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => redeploymentCancelUseCase(idOf(req), actorOf(req), t))
