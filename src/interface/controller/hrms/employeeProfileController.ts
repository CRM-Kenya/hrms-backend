import { ParsedQs } from 'qs'
import { NextFunction, Request, Response } from 'express'
import { ParamsDictionary } from 'express-serve-static-core'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import { successResponse } from '@/infrastructure/helpers/response'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import {
  GetApiV1HrmsEmployeesEmployeeIdDetailsParams,
  PostApiV1HrmsEmployeesEmployeeIdPhoneVerificationBody,
  PutApiV1HrmsEmployeesEmployeeIdExtrasBody,
  PutApiV1HrmsEmployeesEmployeeIdProfileBody,
} from '@/domain/types/models/api.schemas'
import {
  employeePhoneVerifyUseCase,
  employeeProfileUpdateUseCase,
  getEmployeeDetailsUseCase,
} from '@/application/useCase/hrms/employeeProfileUseCase'
import { employeeExtraGetUseCase, employeeExtraSaveUseCase } from '@/application/useCase/hrms/employeeExtraUseCase'
import { MySqlEmployeeExtraRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlEmployeeExtraRepository'
import { MySqlEmployeeProfileRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlEmployeeProfileRepository'
import {
  MySqlEmployeeAddressRepository,
  MySqlEmployeeCertificationRepository,
  MySqlEmployeeEducationRepository,
  MySqlEmployeeExperienceRepository,
  MySqlEmployeeFamilyRepository,
} from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlEmployeeRecordRepository'
import { MySqlEmployeeDocumentRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlEmployeeDocumentRepository'
import { MySqlEmployeeDocumentTypeRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlEmployeeDocumentTypeRepository'

export const getEmployeeDetailsController = async (req: Request<ParamsDictionary, unknown, unknown, GetApiV1HrmsEmployeesEmployeeIdDetailsParams>, res: Response, next: NextFunction) => {
  const employeeId = Number(req.params.employee_id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await getEmployeeDetailsUseCase(
        employeeId,
        req.query.tabs as string | undefined,
        {
          profileRepo: MySqlEmployeeProfileRepository,
          addressRepo: MySqlEmployeeAddressRepository,
          familyRepo: MySqlEmployeeFamilyRepository,
          educationRepo: MySqlEmployeeEducationRepository,
          experienceRepo: MySqlEmployeeExperienceRepository,
          certificationRepo: MySqlEmployeeCertificationRepository,
          documentRepo: MySqlEmployeeDocumentRepository,
          documentTypeRepo: MySqlEmployeeDocumentTypeRepository,
        },
        transaction,
      )
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const employeeProfileUpdateController = async (
  req: Request<ParamsDictionary, null, PutApiV1HrmsEmployeesEmployeeIdProfileBody>,
  res: Response,
  next: NextFunction,
) => {
  const input = req.body
  input.updated_by = req?.user?.employee_id
  const employeeId = Number(req.params.employee_id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await employeeProfileUpdateUseCase(employeeId, input, MySqlEmployeeProfileRepository, transaction)
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const employeePhoneVerifyController = async (
  req: Request<ParamsDictionary, null, PostApiV1HrmsEmployeesEmployeeIdPhoneVerificationBody>,
  res: Response,
  next: NextFunction,
) => {
  const input = req.body
  input.updated_by = req?.user?.employee_id
  const employeeId = Number(req.params.employee_id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await employeePhoneVerifyUseCase(employeeId, input, MySqlEmployeeProfileRepository, transaction)
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const employeeExtraGetController = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await employeeExtraGetUseCase(
        Number(req.params.employee_id),
        { extraRepo: MySqlEmployeeExtraRepository, profileRepo: MySqlEmployeeProfileRepository },
        transaction,
      )
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const employeeExtraSaveController = async (req: Request<ParamsDictionary, unknown, PutApiV1HrmsEmployeesEmployeeIdExtrasBody, ParsedQs>, res: Response, next: NextFunction) => {
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await employeeExtraSaveUseCase(
        Number(req.params.employee_id),
        { ...req.body, updated_by: req?.user?.employee_id },
        { extraRepo: MySqlEmployeeExtraRepository, profileRepo: MySqlEmployeeProfileRepository },
        transaction,
      )
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}
