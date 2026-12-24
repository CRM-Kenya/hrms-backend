import { NextFunction, Request, Response } from 'express'
import { ParamsDictionary } from 'express-serve-static-core'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import { successResponse } from '@/infrastructure/helpers/response'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import {
  getSingleHrmsRoleUseCase,
  hrmsRoleActiveListUseCase,
  hrmsRoleCreateUseCase,
  hrmsRoleDeleteUseCase,
  hrmsRoleEditUseCase,
  hrmsRoleListUseCase,
} from '@/application/useCase/hrms/hrmsRoleUseCase'
import { MySqlHrmsRoleRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlHrmsRoleRepository'
import { MySqlAssignAdminHrmsAccessRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlAssignAdminHrmsAccessRepository'
import {
  GetApiV1HrmsRolesParams,
  PostApiV1HrmsRolesBody,
  PutApiV1HrmsRolesIdBody,
} from '@/domain/types/models/api.schemas'

export const hrmsRoleCreateController = async (
  req: Request<ParamsDictionary, null, PostApiV1HrmsRolesBody>,
  res: Response,
  next: NextFunction,
) => {
  const input = req.body
  input.created_by = req?.user?.employee_id
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await hrmsRoleCreateUseCase(input, MySqlHrmsRoleRepository, transaction)
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const hrmsRoleEditController = async (
  req: Request<ParamsDictionary, null, PutApiV1HrmsRolesIdBody>,
  res: Response,
  next: NextFunction,
) => {
  const input = req.body
  input.updated_by = req?.user?.employee_id
  const id = Number(req.params.id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await hrmsRoleEditUseCase(id, input, MySqlHrmsRoleRepository, transaction)
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const hrmsRoleListController = async (req: Request<ParamsDictionary, unknown, unknown, GetApiV1HrmsRolesParams>, res: Response, next: NextFunction) => {
  const { page = 1, pageSize = 10, searchQuery, sortDirection, is_active = '' } = req.query
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await hrmsRoleListUseCase(
        Number(page),
        Number(pageSize),
        searchQuery as string,
        sortDirection as string,
        is_active as string,
        MySqlHrmsRoleRepository,
        transaction,
      )
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const hrmsRoleActiveListController = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await hrmsRoleActiveListUseCase(MySqlHrmsRoleRepository, transaction)
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const getHrmsRoleController = async (req: Request, res: Response, next: NextFunction) => {
  const id = Number(req.params.id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await getSingleHrmsRoleUseCase(id, MySqlHrmsRoleRepository, transaction)
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const hrmsRoleDeleteController = async (req: Request, res: Response, next: NextFunction) => {
  const id = Number(req.params.id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await hrmsRoleDeleteUseCase(
        id,
        MySqlHrmsRoleRepository,
        MySqlAssignAdminHrmsAccessRepository,
        transaction,
      )
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}
