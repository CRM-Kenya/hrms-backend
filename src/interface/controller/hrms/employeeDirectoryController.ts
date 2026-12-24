import { ParamsDictionary } from 'express-serve-static-core'
import {
  GetApiV1HrmsEmployeesExportParams,
  GetApiV1HrmsEmployeesParams,
  PostApiV1HrmsEmployeesBulkAddBody,
  PostApiV1HrmsEmployeesBulkAddParams,
  PostApiV1HrmsEmployeesBulkUploadBody,
  PostApiV1HrmsEmployeesBulkUploadParams,
} from '@/domain/types/models/api.schemas'
import { NextFunction, Request, Response } from 'express'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import { successResponse } from '@/infrastructure/helpers/response'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import {
  employeeDirectoryExportUseCase,
  employeeDirectoryListUseCase,
  TEmployeeDirectoryQuery,
} from '@/application/useCase/hrms/employeeDirectoryUseCase'
import {
  employeeBulkTemplateUseCase,
  employeeBulkUploadUseCase,
} from '@/application/useCase/hrms/employeeBulkUploadUseCase'
import { MySqlEmployeeDirectoryRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlEmployeeDirectoryRepository'
import {
  employeeCreateBulkTemplateUseCase,
  employeeCreateBulkUseCase,
} from '@/application/useCase/hrms/employeeCreateBulkUseCase'
import { MySqlEmployeeCreateBulkRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlEmployeeCreateBulkRepository'
import { MySqlEmployeeBulkRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlEmployeeBulkRepository'
import { MySqlEmployeeProfileRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlEmployeeProfileRepository'

const num = (value: unknown) =>
  value === undefined || value === null || value === ''
    ? undefined
    : Number(value)

/** Query-string filters of the directory list and export */
// a request whose query is typed by the handler
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type TAnyReq = Request<ParamsDictionary, any, any, any>

export const directoryQueryOf = (req: TAnyReq): TEmployeeDirectoryQuery => {
  const q = req.query
  const active =
    q.is_active === undefined || q.is_active === ''
      ? undefined
      : q.is_active === 'all'
      ? 'all'
      : (Number(q.is_active) as 0 | 1)
  return {
    page: num(q.page),
    pageSize: num(q.pageSize),
    search: (q.search as string) || undefined,
    department_id: num(q.department_id),
    designation_id: num(q.designation_id),
    office_id: num(q.office_id),
    employment_status:
      (q.employment_status as TEmployeeDirectoryQuery['employment_status']) ||
      undefined,
    emp_contract_type: (q.emp_contract_type as string) || undefined,
    is_active: active,
    phone_verified: num(q.phone_verified) as 0 | 1 | undefined,
  }
}

export const employeeDirectoryListController = async (
  req: Request<ParamsDictionary, unknown, unknown, GetApiV1HrmsEmployeesParams>,
  res: Response,
  next: NextFunction,
) => {
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      (transaction) =>
        employeeDirectoryListUseCase(
          directoryQueryOf(req),
          MySqlEmployeeDirectoryRepository,
          transaction,
        ),
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const employeeDirectoryExportController = async (
  req: Request<ParamsDictionary, unknown, unknown, GetApiV1HrmsEmployeesExportParams>,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { fileName, buffer } = await MySQLCommonRepository.wrapInWorkUnitCtx(
      (transaction) =>
        employeeDirectoryExportUseCase(
          directoryQueryOf(req),
          MySqlEmployeeDirectoryRepository,
          transaction,
        ),
    )
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    )
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`)
    res.status(StatusCodes.OK).send(buffer)
  } catch (error) {
    next(error)
  }
}

export const employeeBulkUploadController = async (
  req: Request<ParamsDictionary, unknown, PostApiV1HrmsEmployeesBulkUploadBody, PostApiV1HrmsEmployeesBulkUploadParams>,
  res: Response,
  next: NextFunction,
) => {
  const dryRun = ['1', 'true'].includes(
    String(req.query.dry_run ?? '').toLowerCase(),
  )
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      (transaction) =>
        employeeBulkUploadUseCase(
          req.file,
          { dryRun, updatedBy: req?.user?.employee_id },
          MySqlEmployeeBulkRepository,
          MySqlEmployeeProfileRepository,
          transaction,
        ),
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const employeeBulkTemplateController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { fileName, content } = employeeBulkTemplateUseCase()
    res.setHeader('Content-Type', 'text/csv; charset=utf-8')
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`)
    res.status(StatusCodes.OK).send(content)
  } catch (error) {
    next(error)
  }
}

export const employeeCreateBulkUploadController = async (
  req: Request<ParamsDictionary, unknown, PostApiV1HrmsEmployeesBulkAddBody, PostApiV1HrmsEmployeesBulkAddParams>,
  res: Response,
  next: NextFunction,
) => {
  const dryRun = ['1', 'true'].includes(
    String(req.query.dry_run ?? '').toLowerCase(),
  )
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      (transaction) =>
        employeeCreateBulkUseCase(
          req.file,
          { dryRun, createdBy: req?.user?.employee_id },
          MySqlEmployeeCreateBulkRepository,
          transaction,
        ),
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const employeeCreateBulkTemplateController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { fileName, content } = employeeCreateBulkTemplateUseCase()
    res.setHeader('Content-Type', 'text/csv; charset=utf-8')
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`)
    res.status(StatusCodes.OK).send(content)
  } catch (error) {
    next(error)
  }
}
