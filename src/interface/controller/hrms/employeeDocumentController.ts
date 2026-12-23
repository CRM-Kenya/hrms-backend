import { ParamsDictionary } from 'express-serve-static-core'
import { ParsedQs } from 'qs'
import { NextFunction, Request, Response } from 'express'
import { Transaction } from 'sequelize'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import { successResponse } from '@/infrastructure/helpers/response'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import {
  GetApiV1HrmsEmployeesEmployeeIdDocumentsParams,
  PostApiV1HrmsEmployeesEmployeeIdDocumentsBody,
  PutApiV1HrmsEmployeesEmployeeIdDocumentsIdBody,
  PutApiV1HrmsEmployeesEmployeeIdDocumentsIdVerificationBody,
} from '@/domain/types/models/api.schemas'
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

// a request whose body and query are typed by the handler (helpers read any of them)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type TAnyReq = Request<ParamsDictionary, any, any, any>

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

const userOf = (req: TAnyReq) => req?.user?.employee_id

/** Employee documents are stored like the existing employee attachments: uploads/employee/{employee code}/ */
const s3Uploader: FileUploader = async (file, employeeCode) => {
  const [key] = await uploadFilesToS3([file], 'employee', employeeCode)
  if (!key) throw new Error('Document upload to storage failed')
  return key
}

/* -------------------------------------------------------------------------- */
/*                              EMPLOYEE DOCUMENTS                            */
/* -------------------------------------------------------------------------- */

export const employeeDocumentListController = (req: Request<ParamsDictionary, unknown, unknown, GetApiV1HrmsEmployeesEmployeeIdDocumentsParams>, res: Response, next: NextFunction) => {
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

export const employeeDocumentUploadController = (req: Request<ParamsDictionary, unknown, PostApiV1HrmsEmployeesEmployeeIdDocumentsBody, ParsedQs>, res: Response, next: NextFunction) =>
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

export const employeeDocumentEditController = (req: Request<ParamsDictionary, unknown, PutApiV1HrmsEmployeesEmployeeIdDocumentsIdBody, ParsedQs>, res: Response, next: NextFunction) => {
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

export const employeeDocumentVerifyController = (req: Request<ParamsDictionary, unknown, PutApiV1HrmsEmployeesEmployeeIdDocumentsIdVerificationBody, ParsedQs>, res: Response, next: NextFunction) => {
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
