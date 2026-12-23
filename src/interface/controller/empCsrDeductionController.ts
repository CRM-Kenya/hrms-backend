import { NextFunction, Request, Response } from 'express'
import { ParamsDictionary } from 'express-serve-static-core'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import { successResponse } from '@/infrastructure/helpers/response'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import {
  GetApiV1EmpCsrDeductionsParams,
  PostApiV1EmpCsrDeductionsBody,
  PutApiV1EmpCsrDeductionsIdBody,
} from '@/domain/types/models/api.schemas'
import {
  empCsrDeductionCreateUseCase,
  empCsrDeductionEditUseCase,
  empCsrDeductionListUseCase,
  getSingleEmpCsrDeductionUseCase,
} from '@/application/useCase/empCsrDeductionUseCase'
import { MySqlEmpCsrDeductionRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlEmpCsrDeductionRepository'
import { EmpCsrDeductions } from '@/infrastructure/orm/sqlize/models/EmpCsrDeductions'

export const empCsrDeductionCreateController = async (
  req: Request<ParamsDictionary, null, PostApiV1EmpCsrDeductionsBody>,
  res: Response<void>,
  next: NextFunction,
) => {
  const input = req.body
  input.created_by = req?.user?.employee_id
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) =>
        empCsrDeductionCreateUseCase(
          input,
          MySqlEmpCsrDeductionRepository,
          transaction,
        ),
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const empCsrDeductionEditController = async (
  req: Request<ParamsDictionary, null, PutApiV1EmpCsrDeductionsIdBody>,
  res: Response<any>,
  next: NextFunction,
) => {
  const input = req.body
  input.updated_by = req?.user?.employee_id
  const id = Number(req?.params?.id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) =>
        empCsrDeductionEditUseCase(
          id,
          input,
          MySqlEmpCsrDeductionRepository,
          transaction,
        ),
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const empCsrDeductionListController = async (
  req: Request<ParamsDictionary, unknown, unknown, GetApiV1EmpCsrDeductionsParams>,
  res: Response<EmpCsrDeductions[]>,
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
        empCsrDeductionListUseCase(
          Number(page),
          Number(pageSize),
          searchQuery as {},
          sortDirection as string,
          MySqlEmpCsrDeductionRepository,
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

export const getSingleEmpCsrDeductionController = async (
  req: Request<ParamsDictionary, null, null>,
  res: Response<EmpCsrDeductions>,
  next: NextFunction,
) => {
  const { id } = req.params
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) =>
        getSingleEmpCsrDeductionUseCase(
          parseInt(id as string),
          MySqlEmpCsrDeductionRepository,
          transaction,
        ),
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}
