import { NextFunction, Request, Response } from 'express'
import { ParamsDictionary } from 'express-serve-static-core'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import {
  GetApiV1HrmsLeaveMyPlansParams,
  GetApiV1HrmsLeavePlansHistoryParams,
  GetApiV1LeavePlansParams,
  PostApiV1LeavePlansBody,
  PutApiV1LeavePlansIdBody,
} from '@/domain/types/models/api.schemas'
import { successResponse } from '@/infrastructure/helpers/response'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import {
  getLeavePlanCountsUseCase,
  getSinglePlanUseCase,
  leaveEditUseCase,
  leaveListUseCase,
  planCreateUseCase,
} from '@/application/useCase/leavePlansUseCase'
import { mySqlLeavePlanRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlLeavePlanRepository'
import { LeavePlan } from '@/infrastructure/orm/sqlize/models/LeavePlan'
import { MySqlEmployeeRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlEmployeeReferenceRepository'
import { MySqlNotificationTemplatesRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlNotificationTemplatesRepository'
import {
  addLeavePlanBlockUseCase,
  approveLeavePlanUseCase,
  declineLeavePlanUseCase,
  deleteLeavePlanBlockUseCase,
  leavePlanHistoryUseCase,
  myLeavePlanUseCase,
  submitLeavePlanUseCase,
} from '@/application/useCase/leavePlansUseCase'
import {
  PostApiV1HrmsLeaveMyPlansBody,
  PostApiV1HrmsLeaveMyPlansSubmitBody,
  PutApiV1HrmsLeavePlansIdApproveBody,
  PutApiV1HrmsLeavePlansIdDeclineBody,
} from '@/domain/types/models/api.schemas'
import { leavePlanDeps, queryNumber, runLeaveUseCase } from './hrms/leaveDeps'

export const leavePlanCreateController = async (
  req: Request<ParamsDictionary, null, PostApiV1LeavePlansBody>,
  res: Response<void>,
  next: NextFunction,
) => {
  const input = req.body
  input.emp_id = req?.user?.employee_id
  
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        // B107: a plan with a leave policy is saved as a draft block of the policy plan
        if (input.policy_id) {
          return await addLeavePlanBlockUseCase(
            req.user.employee_id,
            { policy_id: input.policy_id, plan_year: input.plan_year, from_date: input.from_date, to_date: input.to_date, remarks: input.remarks },
            leavePlanDeps,
            transaction,
          )
        }
        return await planCreateUseCase(
          input,
          mySqlLeavePlanRepository,
          req?.files,
          transaction,
          MySqlEmployeeRepository,
          MySqlNotificationTemplatesRepository
        )
      },
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const leavePlanEditController = async (
  req: Request<ParamsDictionary, null, PutApiV1LeavePlansIdBody>,
  res: Response<any>,
  next: NextFunction,
) => {
  const input = req.body
  // input.emp_id = req?.user?.id
  const planId: number = Number(req?.params?.id)

  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await leaveEditUseCase(
          planId,
          input,
          mySqlLeavePlanRepository,
          req?.files,
          transaction,
          MySqlEmployeeRepository,
          MySqlNotificationTemplatesRepository        )
      },
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const leavePlanListController = async (
  req: Request<ParamsDictionary, unknown, unknown, GetApiV1LeavePlansParams>,
  res: Response<LeavePlan[]>,
  next: NextFunction,
) => {
  const {
    page = 1,
    pageSize = 10,
    searchQuery,
    sortDirection,
    emp_id,
    approver_id,
    start_date,
    end_date,
  } = req.query
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await leaveListUseCase(
          Number(page),
          Number(pageSize),
          searchQuery as {},
          sortDirection as string,
          mySqlLeavePlanRepository,
          start_date as string,
          end_date as string,
          transaction,
          emp_id ? Number(emp_id) : undefined,
          approver_id ? Number(approver_id) : undefined
        )
      },
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const getLeavePlanController = async (
  req: Request<ParamsDictionary, null, null>,
  res: Response<LeavePlan>,
  next: NextFunction,
) => {
  const { id } = req.params
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await getSinglePlanUseCase(
          parseInt(id as string),
          mySqlLeavePlanRepository,
          transaction,
        )
      },
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const getLeavePlanCountsController = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const emp_id = req?.user?.employee_id
    const start_date = req?.query?.start_date
      ? new Date(req.query.start_date as string)
      : undefined
    const end_date = req?.query?.end_date
      ? new Date(req.query.end_date as string)
      : undefined
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await getLeavePlanCountsUseCase(
          mySqlLeavePlanRepository,
          transaction,
          emp_id,
          start_date,
          end_date,
        )
      },
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

/* ------------------------------ B107 HRMS leave plans ------------------------------ */

export const myLeavePlanController = (req: Request<ParamsDictionary, unknown, unknown, GetApiV1HrmsLeaveMyPlansParams>, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (transaction) =>
    myLeavePlanUseCase(
      Number(req.user?.employee_id),
      { policy_id: Number(req.query.policy_id), year: queryNumber(req.query.year) ?? new Date().getFullYear() },
      leavePlanDeps,
      transaction,
    ),
  )

export const addLeavePlanBlockController = (req: Request<ParamsDictionary, null, PostApiV1HrmsLeaveMyPlansBody>, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (transaction) => addLeavePlanBlockUseCase(Number(req.user?.employee_id), req.body, leavePlanDeps, transaction))

export const submitLeavePlanController = (req: Request<ParamsDictionary, null, PostApiV1HrmsLeaveMyPlansSubmitBody>, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (transaction) => submitLeavePlanUseCase(Number(req.user?.employee_id), req.body, leavePlanDeps, transaction))

export const deleteLeavePlanBlockController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (transaction) =>
    deleteLeavePlanBlockUseCase(Number(req.user?.employee_id), Number(req.params.id), leavePlanDeps, transaction),
  )

export const approveLeavePlanController = (req: Request<ParamsDictionary, null, PutApiV1HrmsLeavePlansIdApproveBody>, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (transaction) =>
    approveLeavePlanUseCase(Number(req.params.id), { actorId: Number(req.user?.employee_id), comment: req.body.comment }, leavePlanDeps, transaction),
  )

export const declineLeavePlanController = (req: Request<ParamsDictionary, null, PutApiV1HrmsLeavePlansIdDeclineBody>, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (transaction) =>
    declineLeavePlanUseCase(Number(req.params.id), { actorId: Number(req.user?.employee_id), comment: req.body.comment }, leavePlanDeps, transaction),
  )

export const leavePlanHistoryController = (req: Request<ParamsDictionary, unknown, unknown, GetApiV1HrmsLeavePlansHistoryParams>, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (transaction) =>
    leavePlanHistoryUseCase(
      {
        page: queryNumber(req.query.page) ?? 1,
        pageSize: queryNumber(req.query.pageSize) ?? 10,
        searchQuery: req.query.searchQuery as string,
        sortDirection: req.query.sortDirection as string,
        employee_id: queryNumber(req.query.employee_id),
        policy_id: queryNumber(req.query.policy_id),
        plan_year: queryNumber(req.query.plan_year),
        status_id: queryNumber(req.query.status_id),
      },
      leavePlanDeps,
      transaction,
    ),
  )
