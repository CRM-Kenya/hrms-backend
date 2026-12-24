import { NextFunction, Request, Response } from 'express'
import { ParamsDictionary } from 'express-serve-static-core'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import { successResponse } from '@/infrastructure/helpers/response'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import {
  GetApiV1EmpHelbDeductionsParams,
  PostApiV1EmpHelbDeductionsBody,
  PutApiV1EmpHelbDeductionsIdBody,
} from '@/domain/types/models/api.schemas'
import {
  empHelbDeductionCreateUseCase,
  empHelbDeductionEditUseCase,
  empHelbDeductionListUseCase,
  getSingleEmpHelbDeductionUseCase,
} from '@/application/useCase/empHelbDeductionUseCase'
import { MySqlEmpHelbDeductionRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlEmpHelbDeductionRepository'
import { EmpHelbDeductions } from '@/infrastructure/orm/sqlize/models/EmpHelbDeductions'

export const empHelbDeductionCreateController = async (
  req: Request<ParamsDictionary, null, PostApiV1EmpHelbDeductionsBody>,
  res: Response<void>,
  next: NextFunction,
) => {
  const input = req.body
  input.created_by = req?.user?.employee_id
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) =>
        empHelbDeductionCreateUseCase(
          input,
          MySqlEmpHelbDeductionRepository,
          transaction,
        ),
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const empHelbDeductionEditController = async (
  req: Request<ParamsDictionary, null, PutApiV1EmpHelbDeductionsIdBody>,
  res: Response<any>,
  next: NextFunction,
) => {
  const input = req.body
  input.updated_by = req?.user?.employee_id
  const id = Number(req?.params?.id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) =>
        empHelbDeductionEditUseCase(
          id,
          input,
          MySqlEmpHelbDeductionRepository,
          transaction,
        ),
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const empHelbDeductionListController = async (
  req: Request<ParamsDictionary, unknown, unknown, GetApiV1EmpHelbDeductionsParams>,
  res: Response<EmpHelbDeductions[]>,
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
        empHelbDeductionListUseCase(
          Number(page),
          Number(pageSize),
          searchQuery as {},
          sortDirection as string,
          MySqlEmpHelbDeductionRepository,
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

export const getSingleEmpHelbDeductionController = async (
  req: Request<ParamsDictionary, null, null>,
  res: Response<EmpHelbDeductions>,
  next: NextFunction,
) => {
  const { id } = req.params
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) =>
        getSingleEmpHelbDeductionUseCase(
          parseInt(id as string),
          MySqlEmpHelbDeductionRepository,
          transaction,
        ),
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}
