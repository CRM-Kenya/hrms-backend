import { ParamsDictionary } from 'express-serve-static-core'
import {
  GetApiV1HrmsAuditLogsExportParams,
  GetApiV1HrmsAuditLogsParams,
} from '@/domain/types/models/api.schemas'
import { NextFunction, Request, Response } from 'express'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import { successResponse } from '@/infrastructure/helpers/response'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import {
  auditLogActionsUseCase,
  auditLogExportUseCase,
  auditLogListUseCase,
  TAuditLogQuery,
} from '@/application/useCase/hrms/auditLogUseCase'
import { MySqlAuditLogRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlAuditLogRepository'

const num = (value: unknown) =>
  value === undefined || value === null || value === '' ? undefined : Number(value)
const text = (value: unknown) => (value ? String(value) : undefined)

// a request whose query is typed by the handler
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type TAnyReq = Request<ParamsDictionary, any, any, any>

export const auditQueryOf = (req: TAnyReq): TAuditLogQuery => {
  const q = req.query
  return {
    page: num(q.page),
    pageSize: num(q.pageSize),
    search: text(q.search),
    module: text(q.module),
    action: text(q.action),
    initiator_id: num(q.initiator_id),
    subject_employee_id: num(q.subject_employee_id),
    from_date: text(q.from_date),
    to_date: text(q.to_date),
  }
}

export const auditLogListController = async (req: Request<ParamsDictionary, unknown, unknown, GetApiV1HrmsAuditLogsParams>, res: Response, next: NextFunction) => {
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx((transaction) =>
      auditLogListUseCase(auditQueryOf(req), MySqlAuditLogRepository, transaction),
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const auditLogActionsController = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx((transaction) =>
      auditLogActionsUseCase(MySqlAuditLogRepository, transaction),
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const auditLogExportController = async (req: Request<ParamsDictionary, unknown, unknown, GetApiV1HrmsAuditLogsExportParams>, res: Response, next: NextFunction) => {
  try {
    const { fileName, buffer } = await MySQLCommonRepository.wrapInWorkUnitCtx((transaction) =>
      auditLogExportUseCase(auditQueryOf(req), MySqlAuditLogRepository, transaction),
    )
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`)
    res.status(StatusCodes.OK).send(buffer)
  } catch (error) {
    next(error)
  }
}
