import { ensureCanSeeEmployeeLeave } from '@/application/useCase/leaveRequestUseCase'
import { NextFunction, Request, Response } from 'express'
import { ParamsDictionary } from 'express-serve-static-core'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import { successResponse } from '@/infrastructure/helpers/response'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import {
  getLeaveBalanceUseCase,
  initializeLeaveBalanceUseCase,
  updateLeaveBalanceUseCase,
  calculateFinalSettlementUseCase,
  employeeLeaveSummaryUseCase,
  leaveBalanceExportUseCase,
  leaveBalanceListUseCase,
  myLeaveBalancesUseCase,
} from '@/application/useCase/leaveBalanceUseCase'
import { leaveDeps, queryNumber, runLeaveUseCase } from './hrms/leaveDeps'
import { mySqlLeaveBalanceRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlLeaveBalanceRepository'
import { MySqlEmployeeRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlEmployeeReferenceRepository'
import {
  GetApiV1EmployeeIdLeaveBalanceFinalSettlementParams,
  GetApiV1HrmsLeaveBalancesExportParams,
  GetApiV1HrmsLeaveBalancesParams,
  GetApiV1HrmsLeaveEmployeesEmployeeIdSummaryParams,
  GetApiV1HrmsLeaveMyBalancesParams,
  PutApiV1EmployeeIdLeaveBalanceUpdateBody,
} from '@/domain/types/models/api.schemas'

/**
 * Get employee leave balance
 * GET /api/v1/employee/:id/leave-balance
 */
export const getLeaveBalanceController = async (
  req: Request<ParamsDictionary, null, null>,
  res: Response,
  next: NextFunction
) => {
  const emp_id = parseInt(req.params.id!)

  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await getLeaveBalanceUseCase(
          emp_id,
          mySqlLeaveBalanceRepository,
          MySqlEmployeeRepository,
          transaction
        )
      }
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

/**
 * Initialize leave balance for an employee
 * POST /api/v1/employee/:id/leave-balance/initialize
 */
export const initializeLeaveBalanceController = async (
  req: Request<ParamsDictionary, null, null>,
  res: Response,
  next: NextFunction
) => {
  const emp_id = parseInt(req.params.id!)
  const created_by = (req as any).user?.employee_id // Get logged-in user ID from auth middleware

  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await initializeLeaveBalanceUseCase(
          emp_id,
          created_by,
          mySqlLeaveBalanceRepository,
          MySqlEmployeeRepository,
          transaction
        )
      }
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

/**
 * Update employee leave balance (manual adjustment)
 * PUT /api/v1/employee/:id/leave-balance/update
 */
export const updateLeaveBalanceController = async (
  req: Request<ParamsDictionary, null, PutApiV1EmployeeIdLeaveBalanceUpdateBody>,
  res: Response,
  next: NextFunction
) => {
  const emp_id = parseInt(req.params.id!)
  const { new_balance } = req.body
  const updated_by = (req as any).user?.employee_id // Get logged-in user ID from auth middleware

  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await updateLeaveBalanceUseCase(
          emp_id,
          new_balance,
          updated_by,
          mySqlLeaveBalanceRepository,
          MySqlEmployeeRepository,
          transaction
        )
      }
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

/**
 * Calculate final settlement balance for employee leaving mid-cycle
 * GET /api/v1/employee/:id/leave-balance/final-settlement?last_working_day=YYYY-MM-DD
 */
export const calculateFinalSettlementController = async (
  req: Request<ParamsDictionary, unknown, unknown, GetApiV1EmployeeIdLeaveBalanceFinalSettlementParams>,
  res: Response,
  next: NextFunction
) => {
  const emp_id = parseInt(req.params.id!)
  const last_working_day = req.query.last_working_day as string

  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await calculateFinalSettlementUseCase(
          emp_id,
          last_working_day,
          mySqlLeaveBalanceRepository,
          MySqlEmployeeRepository,
          transaction
        )
      }
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}


/* ------------------------------ B107 HRMS leave balances ------------------------------ */

const balanceYearOf = (value: unknown) => queryNumber(value) ?? new Date().getFullYear()

export const myLeaveBalancesController = (req: Request<ParamsDictionary, unknown, unknown, GetApiV1HrmsLeaveMyBalancesParams>, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (transaction) =>
    myLeaveBalancesUseCase(Number(req.user?.employee_id), balanceYearOf(req.query.year), leaveDeps, transaction),
  )

export const leaveBalanceListController = (req: Request<ParamsDictionary, unknown, unknown, GetApiV1HrmsLeaveBalancesParams>, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (transaction) =>
    leaveBalanceListUseCase(
      {
        page: queryNumber(req.query.page) ?? 1,
        pageSize: queryNumber(req.query.pageSize) ?? 10,
        year: balanceYearOf(req.query.year),
        employee_id: queryNumber(req.query.employee_id),
        department_id: queryNumber(req.query.department_id),
        policy_id: queryNumber(req.query.policy_id),
        search: (req.query.search as string) || undefined,
      },
      leaveDeps,
      transaction,
    ),
  )

export const leaveBalanceExportController = async (req: Request<ParamsDictionary, unknown, unknown, GetApiV1HrmsLeaveBalancesExportParams>, res: Response, next: NextFunction) => {
  try {
    const { fileName, buffer } = await MySQLCommonRepository.wrapInWorkUnitCtx((transaction) =>
      leaveBalanceExportUseCase(
        {
          year: balanceYearOf(req.query.year),
          employee_id: queryNumber(req.query.employee_id),
          department_id: queryNumber(req.query.department_id),
          policy_id: queryNumber(req.query.policy_id),
          search: (req.query.search as string) || undefined,
        },
        leaveDeps,
        transaction,
      ),
    )
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`)
    res.status(StatusCodes.OK).send(buffer)
  } catch (error) {
    next(error)
  }
}

export const employeeLeaveSummaryController = (req: Request<ParamsDictionary, unknown, unknown, GetApiV1HrmsLeaveEmployeesEmployeeIdSummaryParams>, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (transaction) =>
    ensureCanSeeEmployeeLeave(Number(req.params.employee_id), Number(req.user?.employee_id), leaveDeps, transaction).then(() =>
      employeeLeaveSummaryUseCase(Number(req.params.employee_id), balanceYearOf(req.query.year), leaveDeps, transaction),
    ),
  )
