import { ParamsDictionary } from 'express-serve-static-core'
import {
  PostApiV1HrmsEmployeeContractsBulkExtendBody,
  PostApiV1HrmsEmployeeContractsBulkExtendParams,
  PostApiV1HrmsEmployeeContractsBulkUploadBody,
  PostApiV1HrmsEmployeeContractsBulkUploadParams,
} from '@/domain/types/models/api.schemas'
import { NextFunction, Request, Response } from 'express'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import { successResponse } from '@/infrastructure/helpers/response'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import {
  employeeContractBulkTemplateUseCase,
  employeeContractBulkUploadUseCase,
  employeeContractExtendTemplateUseCase,
  employeeContractExtendUseCase,
} from '@/application/useCase/hrms/employeeContractUseCase'
import { MySqlEmployeeContractRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlEmployeeContractRepository'

export const employeeContractBulkUploadController = async (req: Request<ParamsDictionary, unknown, PostApiV1HrmsEmployeeContractsBulkUploadBody, PostApiV1HrmsEmployeeContractsBulkUploadParams>, res: Response, next: NextFunction) => {
  const dryRun = ['1', 'true'].includes(String(req.query.dry_run ?? '').toLowerCase())
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await employeeContractBulkUploadUseCase(
        req.file,
        { dryRun, updatedBy: req?.user?.employee_id },
        MySqlEmployeeContractRepository,
        transaction,
      )
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const employeeContractBulkTemplateController = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const { fileName, content } = employeeContractBulkTemplateUseCase()
    res.setHeader('Content-Type', 'text/csv; charset=utf-8')
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`)
    res.status(StatusCodes.OK).send(content)
  } catch (error) {
    next(error)
  }
}

export const employeeContractExtendController = async (req: Request<ParamsDictionary, unknown, PostApiV1HrmsEmployeeContractsBulkExtendBody, PostApiV1HrmsEmployeeContractsBulkExtendParams>, res: Response, next: NextFunction) => {
  const dryRun = ['1', 'true'].includes(String(req.query.dry_run ?? '').toLowerCase())
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await employeeContractExtendUseCase(
        req.file,
        { dryRun, updatedBy: req.user.employee_id },
        MySqlEmployeeContractRepository,
        transaction,
      )
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const employeeContractExtendTemplateController = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const { fileName, content } = employeeContractExtendTemplateUseCase()
    res.setHeader('Content-Type', 'text/csv; charset=utf-8')
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`)
    res.status(StatusCodes.OK).send(content)
  } catch (error) {
    next(error)
  }
}
