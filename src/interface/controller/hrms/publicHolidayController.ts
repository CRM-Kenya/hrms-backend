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

export const publicHolidayListController = (req: Request, res: Response, next: NextFunction) =>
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

export const publicHolidayCreateController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (transaction) => publicHolidayCreateUseCase(req.body, MySqlPublicHolidayRepository, transaction))

export const publicHolidayEditController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (transaction) =>
    publicHolidayEditUseCase(Number(req.params.id), req.body, MySqlPublicHolidayRepository, transaction),
  )

export const publicHolidayDeleteController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (transaction) => publicHolidayDeleteUseCase(Number(req.params.id), MySqlPublicHolidayRepository, transaction))
