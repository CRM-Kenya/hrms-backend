import { NextFunction, Request, Response } from 'express'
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
import { MySqlApprovalRequestRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlApprovalRequestRepository'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import { isDryRun, queryNumber, runLeaveUseCase } from './leaveDeps'

const deps: TPromotionDeps = { repo: MySqlPromotionRepository, approvalRepo: MySqlApprovalRequestRepository }

const actorOf = (req: Request) => Number(req.user?.employee_id)
const idOf = (req: Request) => Number(req.params.id)
const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : undefined)
const paging = (req: Request) => ({ page: queryNumber(req.query.page) ?? 1, pageSize: Math.min(queryNumber(req.query.pageSize) ?? 20, 100), search: text(req.query.search), status: text(req.query.status) })

export const promotionOverviewController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => promotionOverviewUseCase({ range: text(req.query.range) }, actorOf(req), deps, t))

export const promotionListController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => promotionListUseCase(paging(req), actorOf(req), deps, t))

/** Employee side: the logged-in employee's own promotions */
export const promotionMineController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => promotionListUseCase({ ...paging(req), employeeId: actorOf(req) }, actorOf(req), deps, t))

export const promotionMastersController = (_req: Request, res: Response, next: NextFunction) => runLeaveUseCase(res, next, (t) => promotionMastersUseCase(deps, t))

export const promotionEmployeeController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => promotionEmployeeUseCase(Number(req.params.employee_id), deps, t))

export const promotionGetController = (req: Request, res: Response, next: NextFunction) => runLeaveUseCase(res, next, (t) => promotionGetUseCase(idOf(req), deps, t))

export const promotionCreateController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => promotionCreateUseCase(req.body, actorOf(req), deps, t))

export const promotionDecisionController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => promotionDecisionUseCase(idOf(req), req.body, actorOf(req), deps, t))

export const promotionCancelController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => promotionCancelUseCase(idOf(req), actorOf(req), deps, t))

export const promotionSettingsGetController = (_req: Request, res: Response, next: NextFunction) => runLeaveUseCase(res, next, (t) => loadPromotionSettings(deps, t))

export const promotionSettingsSaveController = (req: Request, res: Response, next: NextFunction) =>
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

export const promotionBulkUploadController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => promotionBulkUploadUseCase(req.file, { dryRun: isDryRun(req.query.dry_run), userId: actorOf(req) }, deps, t))
