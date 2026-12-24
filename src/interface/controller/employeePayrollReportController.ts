import { NextFunction, Request, Response } from 'express'
import { ParamsDictionary } from 'express-serve-static-core'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import { successResponse } from '@/infrastructure/helpers/response'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import {
  Employee,
  GetApiV1EmpPayrollEmployeePayrollReportParams,
} from '@/domain/types/models/api.schemas'
import { employeePayrollReportUseCase } from '@/application/useCase/employeePayrollReportUseCase'
import { MySqlEmployeePayrollReportRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlEmployeePayrollReportRepository'

export const employeePayrollReportController = async (
  req: Request<ParamsDictionary, unknown, unknown, GetApiV1EmpPayrollEmployeePayrollReportParams>,
  res: Response<Employee[]>,
  next: NextFunction,
) => {
  const {
    page = 1,
    pageSize = 500,
    searchQuery,
    sortDirection,
    is_active = '',
    is_trainee = '',
    start_date,
    end_date,
  } = req.query
  try {
    const userObj = req?.user ? {
      employee_id: req.user.employee_id,
      department: req.user.department,
      designation: req.user.designation,
      jobRole: req.user.jobRole || req.user.job_role
    } : undefined;

    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await employeePayrollReportUseCase(
          Number(page),
          Number(pageSize),
          searchQuery as {},
          sortDirection as string,
          MySqlEmployeePayrollReportRepository,
          transaction,
          is_active as string,
          start_date as string,
          end_date as string,
          is_trainee as string,
          false,
          userObj,
        )
      },
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}
