import { ParamsDictionary } from 'express-serve-static-core'
import { ParsedQs } from 'qs'
import {
  GetApiV1HrmsLeavePublicHolidaysParams,
  PostApiV1HrmsLeavePublicHolidaysBody,
  PutApiV1HrmsLeavePublicHolidaysIdBody,
} from '@/domain/types/models/api.schemas'
import { NextFunction, Request, Response } from 'express'
import {
  getPublicHolidayUseCase,
  publicHolidayCreateUseCase,
  publicHolidayDeleteUseCase,
  publicHolidayEditUseCase,
  publicHolidayListUseCase,
} from '@/application/useCase/hrms/publicHolidayUseCase'
import { MySqlPublicHolidayRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlPublicHolidayRepository'
import { queryNumber, runLeaveUseCase } from './leaveDeps'

export const publicHolidayListController = (req: Request<ParamsDictionary, unknown, unknown, GetApiV1HrmsLeavePublicHolidaysParams>, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (transaction) =>
    publicHolidayListUseCase(
      {
        page: queryNumber(req.query.page) ?? 1,
        pageSize: queryNumber(req.query.pageSize) ?? 50,
        year: queryNumber(req.query.year),
        search: (req.query.search as string) || undefined,
      },
      MySqlPublicHolidayRepository,
      transaction,
    ),
  )

export const getPublicHolidayController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (transaction) => getPublicHolidayUseCase(Number(req.params.id), MySqlPublicHolidayRepository, transaction))

export const publicHolidayCreateController = (req: Request<ParamsDictionary, unknown, PostApiV1HrmsLeavePublicHolidaysBody, ParsedQs>, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (transaction) => publicHolidayCreateUseCase(req.body, MySqlPublicHolidayRepository, transaction))

export const publicHolidayEditController = (req: Request<ParamsDictionary, unknown, PutApiV1HrmsLeavePublicHolidaysIdBody, ParsedQs>, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (transaction) =>
    publicHolidayEditUseCase(Number(req.params.id), req.body, MySqlPublicHolidayRepository, transaction),
  )

export const publicHolidayDeleteController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (transaction) => publicHolidayDeleteUseCase(Number(req.params.id), MySqlPublicHolidayRepository, transaction))
