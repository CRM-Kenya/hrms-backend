import { NextFunction, Request, Response } from 'express'
import { ParamsDictionary } from 'express-serve-static-core'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import { successResponse } from '@/infrastructure/helpers/response'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import {
  GetApiV1EmpHfclDeductionsParams,
  PostApiV1EmpHfclDeductionsBody,
  PutApiV1EmpHfclDeductionsIdBody,
} from '@/domain/types/models/api.schemas'
import {
  empHfclDeductionCreateUseCase,
  empHfclDeductionEditUseCase,
  empHfclDeductionListUseCase,
  getSingleEmpHfclDeductionUseCase,
} from '@/application/useCase/empHfclDeductionUseCase'
import { MySqlEmpHfclDeductionRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlEmpHfclDeductionRepository'
import { EmpHfclDeductions } from '@/infrastructure/orm/sqlize/models/EmpHfclDeductions'

export const empHfclDeductionCreateController = async (
  req: Request<ParamsDictionary, null, PostApiV1EmpHfclDeductionsBody>,
  res: Response<void>,
  next: NextFunction,
) => {
  const input = req.body
  input.created_by = req?.user?.employee_id
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) =>
        empHfclDeductionCreateUseCase(
          input,
          MySqlEmpHfclDeductionRepository,
          transaction,
        ),
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const empHfclDeductionEditController = async (
  req: Request<ParamsDictionary, null, PutApiV1EmpHfclDeductionsIdBody>,
  res: Response<any>,
  next: NextFunction,
) => {
  const input = req.body
  input.updated_by = req?.user?.employee_id
  const id = Number(req?.params?.id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) =>
        empHfclDeductionEditUseCase(
          id,
          input,
          MySqlEmpHfclDeductionRepository,
          transaction,
        ),
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const empHfclDeductionListController = async (
  req: Request<ParamsDictionary, unknown, unknown, GetApiV1EmpHfclDeductionsParams>,
  res: Response<EmpHfclDeductions[]>,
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
      async (transaction) =>
        empHfclDeductionListUseCase(
          Number(page),
          Number(pageSize),
          searchQuery as {},
          sortDirection as string,
          MySqlEmpHfclDeductionRepository,
          transaction,
          is_active as string,
          start_date as string,
          end_date as string,
        ),
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const getSingleEmpHfclDeductionController = async (
  req: Request<ParamsDictionary, null, null>,
  res: Response<EmpHfclDeductions>,
  next: NextFunction,
) => {
  const { id } = req.params
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) =>
        getSingleEmpHfclDeductionUseCase(
          parseInt(id as string),
          MySqlEmpHfclDeductionRepository,
          transaction,
        ),
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}
