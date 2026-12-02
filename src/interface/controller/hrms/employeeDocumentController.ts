import { NextFunction, Request, Response } from 'express'
import { Transaction } from 'sequelize'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import { successResponse } from '@/infrastructure/helpers/response'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import {
  GetApiV1HrmsEmployeesEmployeeIdDocumentsParams,
  PostApiV1HrmsEmployeeDocumentTypesBody,
  PutApiV1HrmsEmployeeDocumentTypesIdBody,
  PutApiV1HrmsEmployeesEmployeeIdDocumentsIdBody,
  PutApiV1HrmsEmployeesEmployeeIdDocumentsIdVerificationBody,
} from '@/domain/types/models/api.schemas'
import {
  employeeDocumentTypeActiveListUseCase,
  employeeDocumentTypeCreateUseCase,
  employeeDocumentTypeDeleteUseCase,
  employeeDocumentTypeEditUseCase,
  employeeDocumentTypeListUseCase,
  getEmployeeDocumentTypeUseCase,
} from '@/application/useCase/hrms/employeeDocumentTypeUseCase'
import {
  employeeDocumentDeleteUseCase,
  employeeDocumentEditUseCase,
  employeeDocumentListUseCase,
  employeeDocumentUploadUseCase,
  employeeDocumentVerifyUseCase,
  FileUploader,
} from '@/application/useCase/hrms/employeeDocumentUseCase'
import { uploadFilesToS3 } from '@/application/utils/common/uploadsFiles'
import { MySqlEmployeeDocumentTypeRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlEmployeeDocumentTypeRepository'
import { MySqlEmployeeDocumentRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlEmployeeDocumentRepository'
import { MySqlEmployeeProfileRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlEmployeeProfileRepository'

const run = async (
  res: Response,
  next: NextFunction,
  work: (transaction: Transaction) => Promise<unknown>,
) => {
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(work)
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

const userOf = (req: Request) => req?.user?.employee_id

/** Employee documents are stored like the existing employee attachments: uploads/employee/{employee code}/ */
const s3Uploader: FileUploader = async (file, employeeCode) => {
  const [key] = await uploadFilesToS3([file], 'employee', employeeCode)
  if (!key) throw new Error('Document upload to storage failed')
  return key
}

/* -------------------------------------------------------------------------- */
/*                            DOCUMENT TYPES (MASTER)                         */
/* -------------------------------------------------------------------------- */

export const employeeDocumentTypeListController = (req: Request, res: Response, next: NextFunction) => {
  const { page = 1, pageSize = 10, searchQuery, sortDirection, is_active = '', category = '' } = req.query
  return run(res, next, (t) =>
    employeeDocumentTypeListUseCase(
      parseInt(page as string),
      parseInt(pageSize as string),
      searchQuery as string,
      sortDirection as string,
      is_active as string,
      category as string,
      MySqlEmployeeDocumentTypeRepository,
      t,
    ),
  )
}

export const employeeDocumentTypeActiveListController = (req: Request, res: Response, next: NextFunction) =>
  run(res, next, (t) =>
    employeeDocumentTypeActiveListUseCase(
      req.query.category as string | undefined,
      MySqlEmployeeDocumentTypeRepository,
      t,
    ),
  )

export const getEmployeeDocumentTypeController = (req: Request, res: Response, next: NextFunction) =>
  run(res, next, (t) => getEmployeeDocumentTypeUseCase(Number(req.params.id), MySqlEmployeeDocumentTypeRepository, t))

export const employeeDocumentTypeCreateController = (req: Request, res: Response, next: NextFunction) => {
  const input = req.body as PostApiV1HrmsEmployeeDocumentTypesBody
  input.created_by = userOf(req)
  return run(res, next, (t) => employeeDocumentTypeCreateUseCase(input, MySqlEmployeeDocumentTypeRepository, t))
}

export const employeeDocumentTypeEditController = (req: Request, res: Response, next: NextFunction) => {
  const input = req.body as PutApiV1HrmsEmployeeDocumentTypesIdBody
  input.updated_by = userOf(req)
  return run(res, next, (t) =>
    employeeDocumentTypeEditUseCase(Number(req.params.id), input, MySqlEmployeeDocumentTypeRepository, t),
  )
}

export const employeeDocumentTypeDeleteController = (req: Request, res: Response, next: NextFunction) =>
  run(res, next, (t) =>
    employeeDocumentTypeDeleteUseCase(Number(req.params.id), userOf(req), MySqlEmployeeDocumentTypeRepository, t),
  )

/* -------------------------------------------------------------------------- */
/*                              EMPLOYEE DOCUMENTS                            */
/* -------------------------------------------------------------------------- */

export const employeeDocumentListController = (req: Request, res: Response, next: NextFunction) => {
  const filters: GetApiV1HrmsEmployeesEmployeeIdDocumentsParams = {
    document_type_id: req.query.document_type_id ? Number(req.query.document_type_id) : undefined,
    verification_status: req.query.verification_status as GetApiV1HrmsEmployeesEmployeeIdDocumentsParams['verification_status'],
  }
  return run(res, next, (t) =>
    employeeDocumentListUseCase(
      Number(req.params.employee_id),
      filters,
      MySqlEmployeeDocumentRepository,
      MySqlEmployeeDocumentTypeRepository,
      MySqlEmployeeProfileRepository,
      t,
    ),
  )
}

export const employeeDocumentUploadController = (req: Request, res: Response, next: NextFunction) =>
  run(res, next, (t) =>
    employeeDocumentUploadUseCase(
      Number(req.params.employee_id),
      { document_type_id: Number(req.body.document_type_id), created_by: userOf(req) },
      req.file,
      s3Uploader,
      MySqlEmployeeDocumentRepository,
      MySqlEmployeeDocumentTypeRepository,
      MySqlEmployeeProfileRepository,
      t,
    ),
  )

export const employeeDocumentEditController = (req: Request, res: Response, next: NextFunction) => {
  const input = req.body as PutApiV1HrmsEmployeesEmployeeIdDocumentsIdBody
  input.updated_by = userOf(req)
  return run(res, next, (t) =>
    employeeDocumentEditUseCase(
      Number(req.params.employee_id),
      Number(req.params.id),
      input,
      MySqlEmployeeDocumentRepository,
      MySqlEmployeeDocumentTypeRepository,
      t,
    ),
  )
}

export const employeeDocumentDeleteController = (req: Request, res: Response, next: NextFunction) =>
  run(res, next, (t) =>
    employeeDocumentDeleteUseCase(
      Number(req.params.employee_id),
      Number(req.params.id),
      userOf(req),
      MySqlEmployeeDocumentRepository,
      t,
    ),
  )

export const employeeDocumentVerifyController = (req: Request, res: Response, next: NextFunction) => {
  const input = req.body as PutApiV1HrmsEmployeesEmployeeIdDocumentsIdVerificationBody
  input.updated_by = userOf(req)
  return run(res, next, (t) =>
    employeeDocumentVerifyUseCase(
      Number(req.params.employee_id),
      Number(req.params.id),
      input,
      MySqlEmployeeDocumentRepository,
      t,
    ),
  )
}
