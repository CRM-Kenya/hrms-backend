import { ParamsDictionary } from 'express-serve-static-core'
import { ParsedQs } from 'qs'
import {
  GetApiV1HrmsWorkDaysParams,
  PutApiV1HrmsWorkDaysBody,
} from '@/domain/types/models/api.schemas'
import { NextFunction, Request, Response } from 'express'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import { successResponse } from '@/infrastructure/helpers/response'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import { workDayListUseCase, workDaySaveUseCase } from '@/application/useCase/hrms/workDayUseCase'
import { MySqlWorkDayRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlWorkDayRepository'

export const workDayListController = async (req: Request<ParamsDictionary, unknown, unknown, Partial<GetApiV1HrmsWorkDaysParams>>, res: Response, next: NextFunction) => {
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx((transaction) =>
      workDayListUseCase(
        { target_type: (req.query.target_type as 'department' | 'paygrade') ?? 'department', search: req.query.search as string | undefined, organization_id: Number(req.query.organization_id) || null },
        MySqlWorkDayRepository,
        transaction,
      ),
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const workDaySaveController = async (req: Request<ParamsDictionary, unknown, PutApiV1HrmsWorkDaysBody, ParsedQs>, res: Response, next: NextFunction) => {
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx((transaction) =>
      workDaySaveUseCase(req.body, req?.user?.employee_id, MySqlWorkDayRepository, transaction),
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}
