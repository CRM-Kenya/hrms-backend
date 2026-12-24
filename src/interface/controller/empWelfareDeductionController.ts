import { NextFunction, Request, Response } from 'express'
import { ParamsDictionary } from 'express-serve-static-core'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import { successResponse } from '@/infrastructure/helpers/response'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import {
  GetApiV1EmpWelfareDeductionsParams,
  PostApiV1EmpWelfareDeductionsBody,
  PutApiV1EmpWelfareDeductionsIdBody,
} from '@/domain/types/models/api.schemas'
import {
  empWelfareDeductionCreateUseCase,
  empWelfareDeductionEditUseCase,
  empWelfareDeductionListUseCase,
  getSingleEmpWelfareDeductionUseCase,
} from '@/application/useCase/empWelfareDeductionUseCase'
import { MySqlEmpWelfareDeductionRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlEmpWelfareDeductionRepository'
import { EmpWelfareDeductions } from '@/infrastructure/orm/sqlize/models/EmpWelfareDeductions'

export const empWelfareDeductionCreateController = async (
  req: Request<ParamsDictionary, null, PostApiV1EmpWelfareDeductionsBody>,
  res: Response<void>,
  next: NextFunction,
) => {
  const input = req.body
  input.created_by = req?.user?.employee_id
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) =>
        empWelfareDeductionCreateUseCase(
          input,
          MySqlEmpWelfareDeductionRepository,
          transaction,
        ),
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const empWelfareDeductionEditController = async (
  req: Request<ParamsDictionary, null, PutApiV1EmpWelfareDeductionsIdBody>,
  res: Response<any>,
  next: NextFunction,
) => {
  const input = req.body
  input.updated_by = req?.user?.employee_id
  const id = Number(req?.params?.id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) =>
        empWelfareDeductionEditUseCase(
          id,
          input,
          MySqlEmpWelfareDeductionRepository,
          transaction,
        ),
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const empWelfareDeductionListController = async (
  req: Request<ParamsDictionary, unknown, unknown, GetApiV1EmpWelfareDeductionsParams>,
  res: Response<EmpWelfareDeductions[]>,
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
        empWelfareDeductionListUseCase(
          Number(page),
          Number(pageSize),
          searchQuery as {},
          sortDirection as string,
          MySqlEmpWelfareDeductionRepository,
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

export const getSingleEmpWelfareDeductionController = async (
  req: Request<ParamsDictionary, null, null>,
  res: Response<EmpWelfareDeductions>,
  next: NextFunction,
) => {
  const { id } = req.params
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) =>
        getSingleEmpWelfareDeductionUseCase(
          parseInt(id as string),
          MySqlEmpWelfareDeductionRepository,
          transaction,
        ),
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}
