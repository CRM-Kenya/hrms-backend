import { NextFunction, Request, Response } from 'express'
import { ParamsDictionary } from 'express-serve-static-core'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import { successResponse } from '@/infrastructure/helpers/response'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import {
  GetApiV1EmpMhasibuSaccoDeductionsParams,
  PostApiV1EmpMhasibuSaccoDeductionsBody,
  PutApiV1EmpMhasibuSaccoDeductionsIdBody,
} from '@/domain/types/models/api.schemas'
import {
  empMhasibuSaccoDeductionCreateUseCase,
  empMhasibuSaccoDeductionEditUseCase,
  empMhasibuSaccoDeductionListUseCase,
  getSingleEmpMhasibuSaccoDeductionUseCase,
} from '@/application/useCase/empMhasibuSaccoDeductionUseCase'
import { MySqlEmpMhasibuSaccoDeductionRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlEmpMhasibuSaccoDeductionRepository'
import { EmpMhasibuSaccoDeductions } from '@/infrastructure/orm/sqlize/models/EmpMhasibuSaccoDeductions'

export const empMhasibuSaccoDeductionCreateController = async (
  req: Request<ParamsDictionary, null, PostApiV1EmpMhasibuSaccoDeductionsBody>,
  res: Response<void>,
  next: NextFunction,
) => {
  const input = req.body
  input.created_by = req?.user?.employee_id
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) =>
        empMhasibuSaccoDeductionCreateUseCase(
          input,
          MySqlEmpMhasibuSaccoDeductionRepository,
          transaction,
        ),
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const empMhasibuSaccoDeductionEditController = async (
  req: Request<ParamsDictionary, null, PutApiV1EmpMhasibuSaccoDeductionsIdBody>,
  res: Response<any>,
  next: NextFunction,
) => {
  const input = req.body
  input.updated_by = req?.user?.employee_id
  const id = Number(req?.params?.id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) =>
        empMhasibuSaccoDeductionEditUseCase(
          id,
          input,
          MySqlEmpMhasibuSaccoDeductionRepository,
          transaction,
        ),
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const empMhasibuSaccoDeductionListController = async (
  req: Request<ParamsDictionary, unknown, unknown, GetApiV1EmpMhasibuSaccoDeductionsParams>,
  res: Response<EmpMhasibuSaccoDeductions[]>,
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
        empMhasibuSaccoDeductionListUseCase(
          Number(page),
          Number(pageSize),
          searchQuery as {},
          sortDirection as string,
          MySqlEmpMhasibuSaccoDeductionRepository,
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

export const getSingleEmpMhasibuSaccoDeductionController = async (
  req: Request<ParamsDictionary, null, null>,
  res: Response<EmpMhasibuSaccoDeductions>,
  next: NextFunction,
) => {
  const { id } = req.params
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) =>
        getSingleEmpMhasibuSaccoDeductionUseCase(
          parseInt(id as string),
          MySqlEmpMhasibuSaccoDeductionRepository,
          transaction,
        ),
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}
