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
