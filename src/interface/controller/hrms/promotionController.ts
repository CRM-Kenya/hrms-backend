import { ParamsDictionary } from 'express-serve-static-core'
import { ParsedQs } from 'qs'
import {
  GetApiV1HrmsPromotionsOverviewParams,
  GetApiV1HrmsPromotionsParams,
  PostApiV1HrmsPromotionsBody,
  PostApiV1HrmsPromotionsBulkUploadBody,
  PostApiV1HrmsPromotionsBulkUploadParams,
  PostApiV1HrmsPromotionsIdDecisionBody,
  PutApiV1HrmsPromotionsSettingsBody,
} from '@/domain/types/models/api.schemas'
import { NextFunction, Request, Response } from 'express'
import { Transaction } from 'sequelize'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import {
  loadPromotionSettings,
  promotionBulkTemplateUseCase,
  promotionBulkUploadUseCase,
  promotionCancelUseCase,
  promotionCreateUseCase,
  promotionDecisionUseCase,
  promotionEmployeeUseCase,
  promotionGetUseCase,
  promotionListUseCase,
  promotionMastersUseCase,
  promotionOverviewUseCase,
  savePromotionSettings,
  TPromotionDeps,
} from '@/application/useCase/hrms/promotionUseCase'
import { MySqlPromotionRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlPromotionRepository'
import { MySqlHrNotificationRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlHrNotificationRepository'
import { myPromotionLetterUseCase, promotionLetterPreviewUseCase } from '@/application/useCase/hrms/promotionLetterUseCase'
import { MySqlApprovalRequestRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlApprovalRequestRepository'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import { isDryRun, queryNumber, runLeaveUseCase } from './leaveDeps'

// a request whose body and query are typed by the handler (helpers read any of them)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type TAnyReq = Request<ParamsDictionary, any, any, any>

const deps: TPromotionDeps = { repo: MySqlPromotionRepository, approvalRepo: MySqlApprovalRequestRepository, notificationRepo: MySqlHrNotificationRepository }

const actorOf = (req: TAnyReq) => Number(req.user?.employee_id)
const idOf = (req: TAnyReq) => Number(req.params.id)
const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : undefined)
const paging = (req: TAnyReq) => ({ page: queryNumber(req.query.page) ?? 1, pageSize: Math.min(queryNumber(req.query.pageSize) ?? 20, 100), search: text(req.query.search), status: text(req.query.status) })

export const promotionOverviewController = (req: Request<ParamsDictionary, unknown, unknown, GetApiV1HrmsPromotionsOverviewParams>, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => promotionOverviewUseCase({ range: text(req.query.range) }, actorOf(req), deps, t))

export const promotionListController = (req: Request<ParamsDictionary, unknown, unknown, GetApiV1HrmsPromotionsParams>, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => promotionListUseCase(paging(req), actorOf(req), deps, t))

/** Employee side: the logged-in employee's own promotions */
export const promotionMineController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => promotionListUseCase({ ...paging(req), employeeId: actorOf(req) }, actorOf(req), deps, t))

/** the promotion letter as an HTML page: for HRMS admins, and for the employee's own (once it was sent) */
const letterPage = (find: (req: Request, t: Transaction) => Promise<string>) => async (req: Request, res: Response, next: NextFunction) => {
  try {
    const html = await MySQLCommonRepository.wrapInWorkUnitCtx((t: Transaction) => find(req, t))
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    res.status(StatusCodes.OK).send(html)
  } catch (error) {
    next(error)
  }
}
export const promotionLetterController = letterPage((req, t) => promotionLetterPreviewUseCase(idOf(req), deps, t))
export const promotionMyLetterController = letterPage((req, t) => myPromotionLetterUseCase(idOf(req), actorOf(req), deps, t))

export const promotionMastersController = (_req: Request, res: Response, next: NextFunction) => runLeaveUseCase(res, next, (t) => promotionMastersUseCase(deps, t))

export const promotionEmployeeController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => promotionEmployeeUseCase(Number(req.params.employee_id), deps, t))

export const promotionGetController = (req: Request, res: Response, next: NextFunction) => runLeaveUseCase(res, next, (t) => promotionGetUseCase(idOf(req), deps, t))

export const promotionCreateController = (req: Request<ParamsDictionary, unknown, PostApiV1HrmsPromotionsBody, ParsedQs>, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => promotionCreateUseCase(req.body, actorOf(req), deps, t))

export const promotionDecisionController = (req: Request<ParamsDictionary, unknown, PostApiV1HrmsPromotionsIdDecisionBody, ParsedQs>, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => promotionDecisionUseCase(idOf(req), req.body, actorOf(req), deps, t))

export const promotionCancelController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => promotionCancelUseCase(idOf(req), actorOf(req), deps, t))

export const promotionSettingsGetController = (_req: Request, res: Response, next: NextFunction) => runLeaveUseCase(res, next, (t) => loadPromotionSettings(deps, t))

export const promotionSettingsSaveController = (req: Request<ParamsDictionary, unknown, PutApiV1HrmsPromotionsSettingsBody, ParsedQs>, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => savePromotionSettings(req.body, actorOf(req), deps, t))

export const promotionBulkTemplateController = (_req: Request, res: Response, next: NextFunction) => {
  try {
    const { fileName, content } = promotionBulkTemplateUseCase()
    res.setHeader('Content-Type', 'text/csv; charset=utf-8')
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`)
    res.status(StatusCodes.OK).send(content)
  } catch (error) {
    next(error)
  }
}

export const promotionBulkUploadController = (req: Request<ParamsDictionary, unknown, PostApiV1HrmsPromotionsBulkUploadBody, PostApiV1HrmsPromotionsBulkUploadParams>, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => promotionBulkUploadUseCase(req.file, { dryRun: isDryRun(req.query.dry_run), userId: actorOf(req) }, deps, t))
