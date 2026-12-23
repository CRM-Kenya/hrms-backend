import { NextFunction, Request, Response } from 'express'
import { ParamsDictionary } from 'express-serve-static-core'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import { successResponse } from '@/infrastructure/helpers/response'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import {
  GetApiV1EmpLoansParams,
  PostApiV1EmpLoansBody,
  PutApiV1EmpLoansIdBody,
} from '@/domain/types/models/api.schemas'
import { EmpLoans } from "@/infrastructure/orm/sqlize/models/EmpLoans";

import {
    loansCreateUseCase,
    loansEditUseCase,
    loansListUseCase,
    getSingleLoansUseCase,
} from '@/application/useCase/empLoanUseCase'
import { MySqlEmpLoanRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlEmpLoanRepository'

export const loansCreateController = async (
  req: Request<ParamsDictionary, null, PostApiV1EmpLoansBody>,
  res: Response<void>,
  next: NextFunction,
) => {
  const input = req.body
  input.created_by = req?.user?.employee_id
  
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await loansCreateUseCase(
          input,
          MySqlEmpLoanRepository,
          transaction,
        )
      },
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const loansEditController = async (
  req: Request<ParamsDictionary, null, PutApiV1EmpLoansIdBody>,
  res: Response<any>,
  next: NextFunction,
) => {
  const input = req.body
  input.updated_by = req?.user?.employee_id

  const loansId: number = Number(req?.params?.id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await loansEditUseCase(
          loansId,
          input,
          MySqlEmpLoanRepository,
          transaction,
        )
      },
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const loansListController = async (
  req: Request<ParamsDictionary, unknown, unknown, GetApiV1EmpLoansParams>,
  res: Response<EmpLoans[]>,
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
        return await loansListUseCase(
          Number(page),
          Number(pageSize),
          searchQuery as {},
          sortDirection as string,
          MySqlEmpLoanRepository,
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

export const getSingleLoansController = async (
  req: Request<ParamsDictionary, null, null>,
  res: Response<EmpLoans>,
  next: NextFunction,
) => {
  const { id } = req.params
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await getSingleLoansUseCase(
          parseInt(id as string),
          MySqlEmpLoanRepository,
          transaction,
        )
      },
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}
