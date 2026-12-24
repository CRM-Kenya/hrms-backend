import { NextFunction, Request, Response } from 'express'
import { ParamsDictionary } from 'express-serve-static-core'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import { successResponse } from '@/infrastructure/helpers/response'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import {
  Employee,
  GetApiV1EmpPayrollEmployeeListParams,
  GetApiV1EmpPayrollMyParams,
  GetApiV1EmpPayrollParams,
  GetApiV1EmpPayrollUserEmpIdParams,
  PostApiV1EmpPayrollBody,
  PutApiV1EmpPayrollBulkEditBody,
  PutApiV1EmpPayrollIdBody,
} from '@/domain/types/models/api.schemas'
import { EmpPayRoll } from '@/infrastructure/orm/sqlize/models/EmpPayRoll'
import {
  getMyPayslipsUseCase,
  getMyPayslipUseCase,
  payRollCreateUseCase,
  payRollEditUseCase,
  payRollListUseCase,
  getSinglePayRollsUseCase,
  bulkPayRollsUpdateUseCase,
  payrollEmployeesMinimalListUseCase,
  getRunSinglePayRollsUseCase,
  getUserPayRollsUseCase,
} from '@/application/useCase/empPayRollUseCase'
import { MySqlEmpPayRollRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlEmpPayRollRepository'
import { MySqlEmployeeRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlEmployeeReferenceRepository'
import { MySqlNotificationTemplatesRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlNotificationTemplatesRepository'
import { selfDeps } from '@/interface/controller/hrms/loanController'
import { payrollHtml } from '@/application/utils/common/payRolleHtml'
import { applyPayslipReplacements } from '@/application/utils/common/payRollKeyReplacement'

export const payRollCreateController = async (
  req: Request<ParamsDictionary, null, PostApiV1EmpPayrollBody>,
  res: Response<void>,
  next: NextFunction,
) => {

  const input = req.body
  input.created_by = req?.user?.employee_id

  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await payRollCreateUseCase(
          input,
          MySqlEmpPayRollRepository,
          transaction,
          MySqlEmployeeRepository,
          MySqlNotificationTemplatesRepository,
          selfDeps,
        )
      },
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const payRollEditController = async (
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
        return await payRollEditUseCase(
          payRollId,
          input,
          MySqlEmpPayRollRepository,
          transaction,
        )
      },
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const payRollListController = async (
  req: Request<ParamsDictionary, unknown, unknown, GetApiV1EmpPayrollParams>,
  res: Response<EmpPayRoll[]>,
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
    const userObj = req?.user ? {
      employee_id: req.user.employee_id,
      department: req.user.department,
      designation: req.user.designation,
      jobRole: req.user.jobRole || req.user.job_role
    } : undefined;

    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await payRollListUseCase(
          Number(page),
          Number(pageSize),
          searchQuery as {},
          sortDirection as string,
          MySqlEmpPayRollRepository,
          transaction,
          is_active as string,
          start_date as string,
          end_date as string,
          userObj,
        )
      },
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const getSinglePayRollController = async (
  req: Request<ParamsDictionary, null, null>,
  res: Response<EmpPayRoll>,
  next: NextFunction,
) => {
  const { id } = req.params
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await getSinglePayRollsUseCase(
          parseInt(id as string),
          MySqlEmpPayRollRepository,
          transaction,
        )
      },
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const previewPayRollController = async (
  req: Request<ParamsDictionary, null, null>,
  res: Response,
  next: NextFunction,
) => {
  const { id } = req.params
  try {
    const payrollData = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) =>
        MySqlEmpPayRollRepository.getSinglePayRolls(
          parseInt(id as string),
          transaction,
        ),
    )

    if (!payrollData) {
      res.status(StatusCodes.NOT_FOUND).send('PayRoll not found')
      return
    }

    res
      .status(StatusCodes.OK)
      .type('html')
      .send(applyPayslipReplacements(payrollHtml, payrollData))
  } catch (error) {
    next(error)
  }
}

export const bulkPayRollUpdateController = async (
  req: Request<ParamsDictionary, null, PutApiV1EmpPayrollBulkEditBody>,
  res: Response<any>,
  next: NextFunction,
) => {
  const input = req.body
  input.updated_by = req?.user?.employee_id

  try {
    const userObj = req?.user ? {
      employee_id: req.user.employee_id,
      department: req.user.department,
      designation: req.user.designation,
      jobRole: req.user.jobRole || req.user.job_role
    } : undefined;

    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await bulkPayRollsUpdateUseCase(
          input,
          MySqlEmpPayRollRepository,
          transaction,
          MySqlNotificationTemplatesRepository,
          userObj,
        )
      },
    )
    if (result && 'success' in result && !result.success) {
      res.status(StatusCodes.BAD_REQUEST).json(result)
      return
    }
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const payrollEmployeesMinimalListController = async (
  req: Request<ParamsDictionary, unknown, unknown, GetApiV1EmpPayrollEmployeeListParams>,
  res: Response,
  next: NextFunction,
) => {
  const { start_date, end_date, is_active } = req.query
  try {
    const activeFilter =
      is_active === '' || is_active === undefined
        ? undefined
        : Number(is_active)
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await payrollEmployeesMinimalListUseCase(
          start_date as string,
          end_date as string,
          MySqlEmpPayRollRepository,
          transaction,
          activeFilter !== undefined && !Number.isNaN(activeFilter)
            ? activeFilter
            : undefined,
        )
      },
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}
export const getRunSinglePayRollController = async (
  req: Request<ParamsDictionary, null, null>,
  res: Response<EmpPayRoll>,
  next: NextFunction,
) => {
  const { effective_month } = req.params
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await getRunSinglePayRollsUseCase(
          effective_month as string,
          MySqlEmpPayRollRepository,
          transaction,
        )
      },
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const getMyPayslipsController = async (req: Request<ParamsDictionary, unknown, unknown, GetApiV1EmpPayrollMyParams>, res: Response, next: NextFunction) => {
  try {
    const year = Number(req.query.year) || undefined
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) =>
      getMyPayslipsUseCase(Number(req.user?.employee_id), year, MySqlEmpPayRollRepository, transaction),
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const getMyPayslipController = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) =>
      getMyPayslipUseCase(Number(req.params.id), Number(req.user?.employee_id), MySqlEmpPayRollRepository, transaction),
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const getUserPayRollsController = async (
  req: Request<ParamsDictionary, unknown, unknown, GetApiV1EmpPayrollUserEmpIdParams>,
  res: Response<EmpPayRoll>,
  next: NextFunction,
) => {
  const { emp_id } = req.params
  const { start_date, end_date } = req.query
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await getUserPayRollsUseCase(
          parseInt(emp_id as string),
          MySqlEmpPayRollRepository,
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
