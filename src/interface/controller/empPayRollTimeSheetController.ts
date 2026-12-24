import { NextFunction, Request, Response } from 'express'
import { ParamsDictionary } from 'express-serve-static-core'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import { successResponse } from '@/infrastructure/helpers/response'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import {
  GetApiV1EmpPayrollTimesheetEmployeeTimesheetParams,
  GetApiV1EmpPayrollTimesheetParams,
  PostApiV1EmpPayrollBody,
  PutApiV1EmpPayrollIdBody,
} from '@/domain/types/models/api.schemas'
import {
  payRollTimeSheetCreateUseCase,
  payRollTimeSheetEditUseCase,
  payRollTimeSheetListUseCase,
  getSinglePayRollTimeSheetUseCase,
  employeePayrollTimeSheetUseCase,
  getRunSinglePayRollTimeSheetUseCase
} from '@/application/useCase/EmpPayRollTimeSheetUseCase'
import { MySqlEmpPayRollTimeSheetRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlEmpPayRollTimeSheetRepository'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { EmpPayrollTimeSheet } from '@/infrastructure/orm/sqlize/models/EmpPayrollTimeSheet'

export const empPayRollTimeSheetCreateController = async (
  req: Request<ParamsDictionary, null, PostApiV1EmpPayrollBody>,
  res: Response<void>,
  next: NextFunction,
) => {
  const input = req.body
  input.created_by = req?.user?.employee_id

  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await payRollTimeSheetCreateUseCase(
          input,
          MySqlEmpPayRollTimeSheetRepository,
          transaction,
        )
      },
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const payRollTimeSheetEditController = async (
  req: Request<ParamsDictionary, null, PutApiV1EmpPayrollIdBody>,
  res: Response<any>,
  next: NextFunction,
) => {
  const input = req.body
  input.updated_by = req?.user?.employee_id

  const payRollId: number = Number(req?.params?.id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await payRollTimeSheetEditUseCase(
          payRollId,
          input,
          MySqlEmpPayRollTimeSheetRepository,
          transaction,
        )
      },
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const payRollTimeSheetListController = async (
  req: Request<ParamsDictionary, unknown, unknown, GetApiV1EmpPayrollTimesheetParams>,
  res: Response<EmpPayrollTimeSheet[]>,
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
        return await payRollTimeSheetListUseCase(
          Number(page),
          Number(pageSize),
          searchQuery as {},
          sortDirection as string,
          MySqlEmpPayRollTimeSheetRepository,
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

export const getSinglePayRollTimeSheetController = async (
  req: Request<ParamsDictionary, null, null>,
  res: Response<EmpPayrollTimeSheet>,
  next: NextFunction,
) => {
  const { id } = req.params
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await getSinglePayRollTimeSheetUseCase(
          parseInt(id as string),
          MySqlEmpPayRollTimeSheetRepository,
          transaction,
        )
      },
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const employeePayrollTimeSheetController = async (
  req: Request<ParamsDictionary, unknown, unknown, GetApiV1EmpPayrollTimesheetEmployeeTimesheetParams>,
  res: Response<Employee[]>,
  next: NextFunction,
) => {
  const {
    page = 1,
    pageSize = 500,
    searchQuery,
    sortDirection,
    is_active = '',
    start_date,
    end_date,
    is_trainee = '',
  } = req.query
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await employeePayrollTimeSheetUseCase(
          Number(page),
          Number(pageSize),
          searchQuery as {},
          sortDirection as string,
          MySqlEmpPayRollTimeSheetRepository,
          transaction,
          is_active as string,
          start_date as string,
          end_date as string,
          is_trainee as string,
        )
      },
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}
export const getRunSinglePayRollTimeSheetController = async (
  req: Request<ParamsDictionary, null, null>,
  res: Response<EmpPayrollTimeSheet>,
  next: NextFunction,
) => {
  const { effective_month } = req.params
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await getRunSinglePayRollTimeSheetUseCase(
          effective_month as string,
          MySqlEmpPayRollTimeSheetRepository,
          transaction,
        )
      },
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}
