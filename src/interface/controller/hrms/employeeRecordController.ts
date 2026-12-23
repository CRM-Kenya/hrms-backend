import { ParamsDictionary } from 'express-serve-static-core'
import { ParsedQs } from 'qs'
import { NextFunction, Request, Response } from 'express'
import { Transaction } from 'sequelize'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import { successResponse } from '@/infrastructure/helpers/response'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import {
  GetApiV1HrmsEmployeesEmployeeIdFamilyParams,
  PostApiV1HrmsEmployeesEmployeeIdAddressesBody,
  PostApiV1HrmsEmployeesEmployeeIdCertificationsBody,
  PostApiV1HrmsEmployeesEmployeeIdEducationBody,
  PostApiV1HrmsEmployeesEmployeeIdExperienceBody,
  PostApiV1HrmsEmployeesEmployeeIdFamilyBody,
  PutApiV1HrmsEmployeesEmployeeIdAddressesIdBody,
  PutApiV1HrmsEmployeesEmployeeIdCertificationsIdBody,
  PutApiV1HrmsEmployeesEmployeeIdEducationIdBody,
  PutApiV1HrmsEmployeesEmployeeIdExperienceIdBody,
  PutApiV1HrmsEmployeesEmployeeIdFamilyIdBody,
} from '@/domain/types/models/api.schemas'
import {
  employeeAddressCreateUseCase,
  employeeAddressDeleteUseCase,
  employeeAddressEditUseCase,
  employeeAddressListUseCase,
  getEmployeeAddressUseCase,
} from '@/application/useCase/hrms/employeeAddressUseCase'
import {
  employeeFamilyCreateUseCase,
  employeeFamilyDeleteUseCase,
  employeeFamilyEditUseCase,
  employeeFamilyListUseCase,
  getEmployeeFamilyUseCase,
} from '@/application/useCase/hrms/employeeFamilyUseCase'
import {
  employeeEducationCreateUseCase,
  employeeEducationDeleteUseCase,
  employeeEducationEditUseCase,
  employeeEducationListUseCase,
  employeeExperienceCreateUseCase,
  employeeExperienceDeleteUseCase,
  employeeExperienceEditUseCase,
  employeeExperienceListUseCase,
  getEmployeeEducationUseCase,
  getEmployeeExperienceUseCase,
} from '@/application/useCase/hrms/employeeCvUseCase'
import {
  employeeCertificationCreateUseCase,
  employeeCertificationDeleteUseCase,
  employeeCertificationEditUseCase,
  employeeCertificationListUseCase,
  getEmployeeCertificationUseCase,
} from '@/application/useCase/hrms/employeeCertificationUseCase'
import { MySqlEmployeeProfileRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlEmployeeProfileRepository'
import { MySqlEmployeeDocumentRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlEmployeeDocumentRepository'
import {
  MySqlEmployeeAddressRepository,
  MySqlEmployeeCertificationRepository,
  MySqlEmployeeEducationRepository,
  MySqlEmployeeExperienceRepository,
  MySqlEmployeeFamilyRepository,
} from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlEmployeeRecordRepository'

// a request whose body and query are typed by the handler (helpers read any of them)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type TAnyReq = Request<ParamsDictionary, any, any, any>

/** Runs a use case in a transaction and sends the standard success response */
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

const employeeIdOf = (req: TAnyReq) => Number(req.params.employee_id)
const idOf = (req: TAnyReq) => Number(req.params.id)
const userOf = (req: TAnyReq) => req?.user?.employee_id

/* -------------------------------------------------------------------------- */
/*                                  ADDRESSES                                 */
/* -------------------------------------------------------------------------- */

export const employeeAddressListController = (req: Request, res: Response, next: NextFunction) =>
  run(res, next, (t) =>
    employeeAddressListUseCase(employeeIdOf(req), MySqlEmployeeAddressRepository, MySqlEmployeeProfileRepository, t),
  )

export const getEmployeeAddressController = (req: Request, res: Response, next: NextFunction) =>
  run(res, next, (t) => getEmployeeAddressUseCase(employeeIdOf(req), idOf(req), MySqlEmployeeAddressRepository, t))

export const employeeAddressCreateController = (req: Request<ParamsDictionary, unknown, PostApiV1HrmsEmployeesEmployeeIdAddressesBody, ParsedQs>, res: Response, next: NextFunction) => {
  const input = req.body as PostApiV1HrmsEmployeesEmployeeIdAddressesBody
  input.created_by = userOf(req)
  return run(res, next, (t) =>
    employeeAddressCreateUseCase(
      employeeIdOf(req),
      input,
      MySqlEmployeeAddressRepository,
      MySqlEmployeeProfileRepository,
      MySqlEmployeeDocumentRepository,
      t,
    ),
  )
}

export const employeeAddressEditController = (req: Request<ParamsDictionary, unknown, PutApiV1HrmsEmployeesEmployeeIdAddressesIdBody, ParsedQs>, res: Response, next: NextFunction) => {
  const input = req.body as PutApiV1HrmsEmployeesEmployeeIdAddressesIdBody
  input.updated_by = userOf(req)
  return run(res, next, (t) =>
    employeeAddressEditUseCase(
      employeeIdOf(req),
      idOf(req),
      input,
      MySqlEmployeeAddressRepository,
      MySqlEmployeeProfileRepository,
      MySqlEmployeeDocumentRepository,
      t,
    ),
  )
}

export const employeeAddressDeleteController = (req: Request, res: Response, next: NextFunction) =>
  run(res, next, (t) =>
    employeeAddressDeleteUseCase(employeeIdOf(req), idOf(req), userOf(req), MySqlEmployeeAddressRepository, t),
  )

/* -------------------------------------------------------------------------- */
/*                                    FAMILY                                  */
/* -------------------------------------------------------------------------- */

export const employeeFamilyListController = (req: Request<ParamsDictionary, unknown, unknown, GetApiV1HrmsEmployeesEmployeeIdFamilyParams>, res: Response, next: NextFunction) =>
  run(res, next, (t) =>
    employeeFamilyListUseCase(
      employeeIdOf(req),
      req.query.detail_type as string | undefined,
      MySqlEmployeeFamilyRepository,
      MySqlEmployeeProfileRepository,
      t,
    ),
  )

export const getEmployeeFamilyController = (req: Request, res: Response, next: NextFunction) =>
  run(res, next, (t) => getEmployeeFamilyUseCase(employeeIdOf(req), idOf(req), MySqlEmployeeFamilyRepository, t))

export const employeeFamilyCreateController = (req: Request<ParamsDictionary, unknown, PostApiV1HrmsEmployeesEmployeeIdFamilyBody, ParsedQs>, res: Response, next: NextFunction) => {
  const input = req.body as PostApiV1HrmsEmployeesEmployeeIdFamilyBody
  input.created_by = userOf(req)
  return run(res, next, (t) =>
    employeeFamilyCreateUseCase(employeeIdOf(req), input, MySqlEmployeeFamilyRepository, MySqlEmployeeProfileRepository, t),
  )
}

export const employeeFamilyEditController = (req: Request<ParamsDictionary, unknown, PutApiV1HrmsEmployeesEmployeeIdFamilyIdBody, ParsedQs>, res: Response, next: NextFunction) => {
  const input = req.body as PutApiV1HrmsEmployeesEmployeeIdFamilyIdBody
  input.updated_by = userOf(req)
  return run(res, next, (t) =>
    employeeFamilyEditUseCase(employeeIdOf(req), idOf(req), input, MySqlEmployeeFamilyRepository, t),
  )
}

export const employeeFamilyDeleteController = (req: Request, res: Response, next: NextFunction) =>
  run(res, next, (t) =>
    employeeFamilyDeleteUseCase(employeeIdOf(req), idOf(req), userOf(req), MySqlEmployeeFamilyRepository, t),
  )

/* -------------------------------------------------------------------------- */
/*                                  EDUCATION                                 */
/* -------------------------------------------------------------------------- */

export const employeeEducationListController = (req: Request, res: Response, next: NextFunction) =>
  run(res, next, (t) =>
    employeeEducationListUseCase(employeeIdOf(req), MySqlEmployeeEducationRepository, MySqlEmployeeProfileRepository, t),
  )

export const getEmployeeEducationController = (req: Request, res: Response, next: NextFunction) =>
  run(res, next, (t) => getEmployeeEducationUseCase(employeeIdOf(req), idOf(req), MySqlEmployeeEducationRepository, t))

export const employeeEducationCreateController = (req: Request<ParamsDictionary, unknown, PostApiV1HrmsEmployeesEmployeeIdEducationBody, ParsedQs>, res: Response, next: NextFunction) => {
  const input = req.body as PostApiV1HrmsEmployeesEmployeeIdEducationBody
  input.created_by = userOf(req)
  return run(res, next, (t) =>
    employeeEducationCreateUseCase(
      employeeIdOf(req),
      input,
      MySqlEmployeeEducationRepository,
      MySqlEmployeeProfileRepository,
      MySqlEmployeeDocumentRepository,
      t,
    ),
  )
}

export const employeeEducationEditController = (req: Request<ParamsDictionary, unknown, PutApiV1HrmsEmployeesEmployeeIdEducationIdBody, ParsedQs>, res: Response, next: NextFunction) => {
  const input = req.body as PutApiV1HrmsEmployeesEmployeeIdEducationIdBody
  input.updated_by = userOf(req)
  return run(res, next, (t) =>
    employeeEducationEditUseCase(
      employeeIdOf(req),
      idOf(req),
      input,
      MySqlEmployeeEducationRepository,
      MySqlEmployeeDocumentRepository,
      t,
    ),
  )
}

export const employeeEducationDeleteController = (req: Request, res: Response, next: NextFunction) =>
  run(res, next, (t) =>
    employeeEducationDeleteUseCase(employeeIdOf(req), idOf(req), userOf(req), MySqlEmployeeEducationRepository, t),
  )

/* -------------------------------------------------------------------------- */
/*                                 EXPERIENCE                                 */
/* -------------------------------------------------------------------------- */

export const employeeExperienceListController = (req: Request, res: Response, next: NextFunction) =>
  run(res, next, (t) =>
    employeeExperienceListUseCase(employeeIdOf(req), MySqlEmployeeExperienceRepository, MySqlEmployeeProfileRepository, t),
  )

export const getEmployeeExperienceController = (req: Request, res: Response, next: NextFunction) =>
  run(res, next, (t) => getEmployeeExperienceUseCase(employeeIdOf(req), idOf(req), MySqlEmployeeExperienceRepository, t))

export const employeeExperienceCreateController = (req: Request<ParamsDictionary, unknown, PostApiV1HrmsEmployeesEmployeeIdExperienceBody, ParsedQs>, res: Response, next: NextFunction) => {
  const input = req.body as PostApiV1HrmsEmployeesEmployeeIdExperienceBody
  input.created_by = userOf(req)
  return run(res, next, (t) =>
    employeeExperienceCreateUseCase(
      employeeIdOf(req),
      input,
      MySqlEmployeeExperienceRepository,
      MySqlEmployeeProfileRepository,
      t,
    ),
  )
}

export const employeeExperienceEditController = (req: Request<ParamsDictionary, unknown, PutApiV1HrmsEmployeesEmployeeIdExperienceIdBody, ParsedQs>, res: Response, next: NextFunction) => {
  const input = req.body as PutApiV1HrmsEmployeesEmployeeIdExperienceIdBody
  input.updated_by = userOf(req)
  return run(res, next, (t) =>
    employeeExperienceEditUseCase(employeeIdOf(req), idOf(req), input, MySqlEmployeeExperienceRepository, t),
  )
}

export const employeeExperienceDeleteController = (req: Request, res: Response, next: NextFunction) =>
  run(res, next, (t) =>
    employeeExperienceDeleteUseCase(employeeIdOf(req), idOf(req), userOf(req), MySqlEmployeeExperienceRepository, t),
  )

/* -------------------------------------------------------------------------- */
/*                                CERTIFICATIONS                              */
/* -------------------------------------------------------------------------- */

export const employeeCertificationListController = (req: Request, res: Response, next: NextFunction) =>
  run(res, next, (t) =>
    employeeCertificationListUseCase(
      employeeIdOf(req),
      MySqlEmployeeCertificationRepository,
      MySqlEmployeeProfileRepository,
      t,
    ),
  )

export const getEmployeeCertificationController = (req: Request, res: Response, next: NextFunction) =>
  run(res, next, (t) =>
    getEmployeeCertificationUseCase(employeeIdOf(req), idOf(req), MySqlEmployeeCertificationRepository, t),
  )

export const employeeCertificationCreateController = (req: Request<ParamsDictionary, unknown, PostApiV1HrmsEmployeesEmployeeIdCertificationsBody, ParsedQs>, res: Response, next: NextFunction) => {
  const input = req.body as PostApiV1HrmsEmployeesEmployeeIdCertificationsBody
  input.created_by = userOf(req)
  return run(res, next, (t) =>
    employeeCertificationCreateUseCase(
      employeeIdOf(req),
      input,
      MySqlEmployeeCertificationRepository,
      MySqlEmployeeProfileRepository,
      MySqlEmployeeDocumentRepository,
      t,
    ),
  )
}

export const employeeCertificationEditController = (req: Request<ParamsDictionary, unknown, PutApiV1HrmsEmployeesEmployeeIdCertificationsIdBody, ParsedQs>, res: Response, next: NextFunction) => {
  const input = req.body as PutApiV1HrmsEmployeesEmployeeIdCertificationsIdBody
  input.updated_by = userOf(req)
  return run(res, next, (t) =>
    employeeCertificationEditUseCase(
      employeeIdOf(req),
      idOf(req),
      input,
      MySqlEmployeeCertificationRepository,
      MySqlEmployeeDocumentRepository,
      t,
    ),
  )
}

export const employeeCertificationDeleteController = (req: Request, res: Response, next: NextFunction) =>
  run(res, next, (t) =>
    employeeCertificationDeleteUseCase(
      employeeIdOf(req),
      idOf(req),
      userOf(req),
      MySqlEmployeeCertificationRepository,
      t,
    ),
  )
