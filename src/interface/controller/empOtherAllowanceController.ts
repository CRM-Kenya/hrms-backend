import { NextFunction, Request, Response } from 'express'
import { ParamsDictionary } from 'express-serve-static-core'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import { successResponse } from '@/infrastructure/helpers/response'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import {
  GetApiV1EmpOtherAllowanceParams,
  PostApiV1EmpOtherAllowanceBody,
  PutApiV1EmpOtherAllowanceIdBody,
} from '@/domain/types/models/api.schemas'
import { EmpOtherAllowance } from "@/infrastructure/orm/sqlize/models/EmpOtherAllowance";
import {
  allowanceCreateUseCase,
  allowanceEditUseCase,
  allowanceListUseCase,
  getSingleAllowancesUseCase,
} from '@/application/useCase/empOtherAllowanceUseCase'
import { MySqlEmpOtherAllowanceRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlEmpOtherAllowanceRepository'

export const allowanceCreateController = async (
  req: Request<ParamsDictionary, null, PostApiV1EmpOtherAllowanceBody>,
  res: Response<void>,
  next: NextFunction,
) => {
  const input = req.body
  input.created_by = req?.user?.employee_id

  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await allowanceCreateUseCase(
          input,
          MySqlEmpOtherAllowanceRepository,
          transaction,
        )
      },
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const allowanceEditController = async (
  req: Request<ParamsDictionary, null, PutApiV1EmpOtherAllowanceIdBody>,
  res: Response<any>,
  next: NextFunction,
) => {
  const input = req.body
  input.updated_by = req?.user?.employee_id

  const allowanceId: number = Number(req?.params?.id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await allowanceEditUseCase(
          allowanceId,
          input,
          MySqlEmpOtherAllowanceRepository,
          transaction,
        )
      },
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const allowanceListController = async (
  req: Request<ParamsDictionary, unknown, unknown, GetApiV1EmpOtherAllowanceParams>,
  res: Response<EmpOtherAllowance[]>,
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
        return await allowanceListUseCase(
          Number(page),
          Number(pageSize),
          searchQuery as {},
          sortDirection as string,
          MySqlEmpOtherAllowanceRepository,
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

export const getSingleAllowanceController = async (
  req: Request<ParamsDictionary, null, null>,
  res: Response<EmpOtherAllowance>,
  next: NextFunction,
) => {
  const { id } = req.params
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await getSingleAllowancesUseCase(
          parseInt(id as string),
          MySqlEmpOtherAllowanceRepository,
          transaction,
        )
      },
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}
