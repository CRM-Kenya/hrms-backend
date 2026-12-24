import { NextFunction, Request, Response } from 'express'
import { ParamsDictionary } from 'express-serve-static-core'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import { successResponse } from '@/infrastructure/helpers/response'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import {
  GetApiV1EmpOtherDeductionsLeavesEmpIdParams,
  GetApiV1EmpOtherDeductionsParams,
  PostApiV1EmpOtherDeductionsBody,
  PutApiV1EmpOtherDeductionsIdBody,
} from '@/domain/types/models/api.schemas'
import { EmpOtherDeductions } from '@/infrastructure/orm/sqlize/models/EmpOtherDeductions'
import {
  deductionCreateUseCase,
  deductionEditUseCase,
  deductionListUseCase,
  getSingleDeductionsUseCase,
  getSingleEmployeeLeavesUseCase,
} from '@/application/useCase/empOtherDeductionUseCase'
import { MySqlEmpOtherDeductionRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlEmpOtherDeductionRepository'

export const deductionCreateController = async (
  req: Request<ParamsDictionary, null, PostApiV1EmpOtherDeductionsBody>,
  res: Response<void>,
  next: NextFunction,
) => {
  const input = req.body
  input.created_by = req?.user?.employee_id

  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await deductionCreateUseCase(
          input,
          MySqlEmpOtherDeductionRepository,
          transaction,
        )
      },
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const deductionEditController = async (
  req: Request<ParamsDictionary, null, PutApiV1EmpOtherDeductionsIdBody>,
  res: Response<any>,
  next: NextFunction,
) => {
  const input = req.body
  input.updated_by = req?.user?.employee_id

  const deductionId: number = Number(req?.params?.id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await deductionEditUseCase(
          deductionId,
          input,
          MySqlEmpOtherDeductionRepository,
          transaction,
        )
      },
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const deductionListController = async (
  req: Request<ParamsDictionary, unknown, unknown, GetApiV1EmpOtherDeductionsParams>,
  res: Response<EmpOtherDeductions[]>,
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
        return await deductionListUseCase(
          Number(page),
          Number(pageSize),
          searchQuery as {},
          sortDirection as string,
          MySqlEmpOtherDeductionRepository,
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

export const getSingleDeductionController = async (
  req: Request<ParamsDictionary, null, null>,
  res: Response<EmpOtherDeductions>,
  next: NextFunction,
) => {
  const { id } = req.params
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await getSingleDeductionsUseCase(
          parseInt(id as string),
          MySqlEmpOtherDeductionRepository,
          transaction,
        )
      },
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const getSingleEmployeeLeavesController = async (
  req: Request<ParamsDictionary, unknown, unknown, GetApiV1EmpOtherDeductionsLeavesEmpIdParams>,
  res: Response<EmpOtherDeductions>,
  next: NextFunction,
) => {
  const { emp_id } = req.params
  const {
    start_date,
    end_date,
  } = req.query
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await getSingleEmployeeLeavesUseCase(
          parseInt(emp_id as string),
          MySqlEmpOtherDeductionRepository,
          transaction,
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