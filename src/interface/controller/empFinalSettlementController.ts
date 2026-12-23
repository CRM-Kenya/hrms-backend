import { ParsedQs } from 'qs'
import { NextFunction, Request, Response } from 'express'
import { ParamsDictionary } from 'express-serve-static-core'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import {
  GetApiV1FinalSettlementParams,
  PostApiV1FinalSettlementBody,
  PostApiV1FinalSettlementCalculateBody,
  PutApiV1FinalSettlementIdBody,
} from '@/domain/types/models/api.schemas'
import { logger } from '@/infrastructure/helpers/logger'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import { successResponse } from '@/infrastructure/helpers/response'
import {
  finalSettlementCreateUseCase,
  finalSettlementListUseCase,
  getSingleFinalSettlementUseCase,
  finalSettlementUpdateUseCase,
  empWorkingDaysUseCase,
  finalSettlementCalculationUseCase,
} from '@/application/useCase/empFinalSettlementUseCase'
import { MySqlEmpFinalSettlementRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlEmpFinalSettlementRepository'
import eventEmitter from '@/infrastructure/webserver/express/eventEmitter'
import { EmpFinalSettlement } from '@/infrastructure/orm/sqlize/models/EmpFinalSettlement'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import dayjs from 'dayjs'
import { MySqlEmployeeRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlEmployeeReferenceRepository'
import { MySqlEmployeePayrollReportRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlEmployeePayrollReportRepository'

export const finalSettlementCalculationController = async (
  req: Request<ParamsDictionary, unknown, PostApiV1FinalSettlementCalculateBody, ParsedQs>,
  res: Response,
  next: NextFunction,
) => {
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) =>
        finalSettlementCalculationUseCase(
          req.body,
          MySqlEmployeePayrollReportRepository,
          transaction,
        ),
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const finalSettlementCreateController = async (
  req: Request<ParamsDictionary, null, PostApiV1FinalSettlementBody>,
  res: Response<number>,
  next: NextFunction,
) => {
  const input: PostApiV1FinalSettlementBody = req.body
  input.created_by = req?.user?.employee_id

  logger.info(`Request: ${JSON.stringify(input, null, 2)}`)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await finalSettlementCreateUseCase(
          input,
          MySqlEmpFinalSettlementRepository,
          transaction,
          MySqlEmployeeRepository,
        )
      },
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const finalSettlementListController = async (
  req: Request<ParamsDictionary, unknown, unknown, GetApiV1FinalSettlementParams>,
  res: Response<EmpFinalSettlement[]>,
  next: NextFunction,
) => {
  const {
    page = 1,
    pageSize = 10,
    searchQuery,
    sortDirection,
    start_date,
    end_date,
    is_active = '',
  } = req.query
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await finalSettlementListUseCase(
          Number(page),
          Number(pageSize),
          searchQuery as {},
          sortDirection as string,
          MySqlEmpFinalSettlementRepository,
          start_date as string,
          end_date as string,
          transaction,
          is_active as string,
        )
      },
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const getFinalSettlementController = async (
  req: Request<ParamsDictionary, null, null>,
  res: Response<EmpFinalSettlement>,
  next: NextFunction,
) => {
  const { id } = req.params
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await getSingleFinalSettlementUseCase(
          parseInt(id as string),
          MySqlEmpFinalSettlementRepository,
          transaction,
        )
      },
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const finalSettlementUpdateController = async (
  req: Request<ParamsDictionary, null, PutApiV1FinalSettlementIdBody>,
  res: Response<any>,
  next: NextFunction,
) => {
  const input = req.body
  const id: number = Number(req?.params?.id)
  input.updated_by = req?.user?.employee_id

  if (input.reviewed_by) {
    input.reviewed_at = dayjs().tz('Africa/Nairobi').format('YYYY-MM-DD HH:mm:ss')
  } else if (input.approved_by) {
    input.approved_at = dayjs().tz('Africa/Nairobi').format('YYYY-MM-DD HH:mm:ss')
  } else if (input.final_approved_by) {
    input.final_approved_at = dayjs()
      .tz('Africa/Nairobi')
      .format('YYYY-MM-DD HH:mm:ss')
  }else if (input.rejected_by){
     input.rejected_at = dayjs().tz('Africa/Nairobi').format('YYYY-MM-DD HH:mm:ss')
  }else if (input.rejected_by == null){
     input.rejected_at = ''
  }
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await finalSettlementUpdateUseCase(
          id,
          input,
          MySqlEmpFinalSettlementRepository,
          transaction,
          MySqlEmployeeRepository,
        )
      },
    )
    if (result) {
      eventEmitter.emit('updatedDataList', result)
    }
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const getEmpWorkingDaysController = async (
  req: Request<
    ParamsDictionary,
    null,
    null,
    { start_date: string; end_date: string }
  >,
  res: Response<Employee>,
  next: NextFunction,
) => {
  const { emp_id } = req.params
  const { start_date, end_date } = req.query

  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await empWorkingDaysUseCase(
          transaction,
          MySqlEmpFinalSettlementRepository,
          parseInt(emp_id as string),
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
