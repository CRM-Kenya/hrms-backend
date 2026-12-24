import { NextFunction, Request, Response } from 'express'
import { ParamsDictionary } from 'express-serve-static-core'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import { successResponse } from '@/infrastructure/helpers/response'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import {
  GetApiV1EmpAdvanceParams,
  PostApiV1EmpAdvanceBody,
  PutApiV1EmpAdvanceIdBody,
} from '@/domain/types/models/api.schemas'
import { EmpAdvances } from '@/infrastructure/orm/sqlize/models/EmpAdvances'
import {
  advanceCreateUseCase,
  advanceEditUseCase,
  advanceListUseCase,
  getSingleAdvancesUseCase,
} from '@/application/useCase/empAdvanceUseCase'
import { MySqlEmpAdvanceRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlEmpAdvanceRepository'

export const advanceCreateController = async (
  req: Request<ParamsDictionary, null, PostApiV1EmpAdvanceBody>,
  res: Response<void>,
  next: NextFunction,
) => {
  const input = req.body
  input.created_by = req?.user?.employee_id
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await advanceCreateUseCase(
          input,
          MySqlEmpAdvanceRepository,
          transaction,
        )
      },
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const advanceEditController = async (
  req: Request<ParamsDictionary, null, PutApiV1EmpAdvanceIdBody>,
  res: Response<any>,
  next: NextFunction,
) => {
  const input = req.body
  input.updated_by = req?.user?.employee_id

  const advanceId: number = Number(req?.params?.id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await advanceEditUseCase(
          advanceId,
          input,
          MySqlEmpAdvanceRepository,
          transaction,
        )
      },
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const advanceListController = async (
  req: Request<ParamsDictionary, unknown, unknown, GetApiV1EmpAdvanceParams>,
  res: Response<EmpAdvances[]>,
  next: NextFunction,
) => {
  const {
    page = 1,
    pageSize = 10,
    searchQuery,
    sortDirection,
    is_active = '',
    start_date,
    end_date,
  } = req.query
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await advanceListUseCase(
          Number(page),
          Number(pageSize),
          searchQuery as {},
          sortDirection as string,
          MySqlEmpAdvanceRepository,
          transaction,
          is_active as string,
          start_date as string,
          end_date as string,
        )
      },
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const getSingleAdvanceController = async (
  req: Request<ParamsDictionary, null, null>,
  res: Response<EmpAdvances>,
  next: NextFunction,
) => {
  const { id } = req.params
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await getSingleAdvancesUseCase(
          parseInt(id as string),
          MySqlEmpAdvanceRepository,
          transaction,
        )
      },
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}
