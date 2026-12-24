import { NextFunction, Request, Response } from 'express'
import { ParamsDictionary } from 'express-serve-static-core'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import { successResponse } from '@/infrastructure/helpers/response'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import {
  GetApiV1HrmsAnnouncementsParams,
  GetApiV1HrmsAnnouncementsScope,
  PostApiV1HrmsAnnouncementsBody,
  PutApiV1HrmsAnnouncementsIdBody,
} from '@/domain/types/models/api.schemas'

import {
    announcementCreateUseCase,
    announcementEditUseCase,
    announcementListUseCase,
    getSingleAnnouncementUseCase,
} from '@/application/useCase/hrms/announcementUseCase'
import { mySqlAnnouncementRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlAnnouncementRepository'
import { MySqlAnnouncementParticipantRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlAnnouncementParticipantRepository'

export const announcementCreateController = async (
  req: Request<ParamsDictionary, null, PostApiV1HrmsAnnouncementsBody>,
  res: Response,
  next: NextFunction,
) => {
  const input = req.body
  input.created_by = req?.user?.employee_id

  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await announcementCreateUseCase(
          input,
          mySqlAnnouncementRepository,
          MySqlAnnouncementParticipantRepository,
          transaction,
        )
      },
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const announcementEditController = async (
  req: Request<ParamsDictionary, null, PutApiV1HrmsAnnouncementsIdBody>,
  res: Response,
  next: NextFunction,
) => {
  const input = req.body
  input.updated_by = req?.user?.employee_id

  const announcementId: number = Number(req?.params?.id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await announcementEditUseCase(
          announcementId,
          input,
          mySqlAnnouncementRepository,
          MySqlAnnouncementParticipantRepository,
          transaction,
        )
      },
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const announcementListController = async (
  req: Request<ParamsDictionary, unknown, unknown, GetApiV1HrmsAnnouncementsParams>,
  res: Response,
  next: NextFunction,
) => {
  const { page = 1, pageSize = 10, searchQuery, sortDirection,start_date,
    end_date, scope } = req.query
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await announcementListUseCase(
          Number(req?.user?.employee_id),
          Number(page),
          Number(pageSize),
          searchQuery as string,
          sortDirection as string,
          mySqlAnnouncementRepository,
          MySqlAnnouncementParticipantRepository,
          transaction,
          start_date as string,
          end_date as string,
          scope === GetApiV1HrmsAnnouncementsScope.manage,
        )
      },
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const getannouncementController = async (
  req: Request<ParamsDictionary, null, null>,
  res: Response,
  next: NextFunction,
) => {
  const { id } = req.params
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await getSingleAnnouncementUseCase(
          parseInt(id as string),
          mySqlAnnouncementRepository,
          MySqlAnnouncementParticipantRepository,
          transaction,
        )
      },
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}