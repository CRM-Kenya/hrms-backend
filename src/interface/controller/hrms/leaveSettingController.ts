import { NextFunction, Request, Response } from 'express'
import { ParamsDictionary } from 'express-serve-static-core'
import { leaveSettingListUseCase, leaveSettingSaveUseCase } from '@/application/useCase/hrms/leaveSettingUseCase'
import { MySqlLeaveSettingRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlLeaveSettingRepository'
import { PutApiV1HrmsLeaveSettingsBody } from '@/domain/types/models/api.schemas'
import { runLeaveUseCase } from './leaveDeps'

export const leaveSettingListController = (_req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (transaction) => leaveSettingListUseCase(MySqlLeaveSettingRepository, transaction))

export const leaveSettingSaveController = (req: Request<ParamsDictionary, null, PutApiV1HrmsLeaveSettingsBody>, res: Response, next: NextFunction) => {
  const input = req.body
  input.updated_by = req?.user?.employee_id
  return runLeaveUseCase(res, next, (transaction) => leaveSettingSaveUseCase(input, MySqlLeaveSettingRepository, transaction))
}
