import { NextFunction, Request, Response } from 'express'
import { ParamsDictionary } from 'express-serve-static-core'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import { successResponse } from '@/infrastructure/helpers/response'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import {
  getSingleSurveyUseCase,
  surveyCreateUseCase,
  surveyDeleteUseCase,
  surveyEditUseCase,
  surveyListUseCase,
} from '@/application/useCase/hrms/surveyUseCase'
import { MySqlSurveyRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlSurveyRepository'
import { MySqlSurveyQuestionAssignmentRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlSurveyQuestionAssignmentRepository'
import { MySqlSurveyAdministrationRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlSurveyAdministrationRepository'
import { MySqlSurveyParticipantRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlSurveyParticipantRepository'
import { MySqlSurveyResponseRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlSurveyResponseRepository'
import {
  GetApiV1HrmsSurveysParams,
  PostApiV1HrmsSurveysBody,
  PutApiV1HrmsSurveysIdBody,
} from '@/domain/types/models/api.schemas'

export const surveyCreateController = async (
  req: Request<ParamsDictionary, null, PostApiV1HrmsSurveysBody>,
  res: Response,
  next: NextFunction,
) => {
  const input = req.body
  input.created_by = req?.user?.employee_id
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await surveyCreateUseCase(input, MySqlSurveyRepository, transaction)
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const surveyEditController = async (
  req: Request<ParamsDictionary, null, PutApiV1HrmsSurveysIdBody>,
  res: Response,
  next: NextFunction,
) => {
  const input = req.body
  input.updated_by = req?.user?.employee_id
  const id = Number(req.params.id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await surveyEditUseCase(id, input, MySqlSurveyRepository, transaction)
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const surveyListController = async (req: Request<ParamsDictionary, unknown, unknown, GetApiV1HrmsSurveysParams>, res: Response, next: NextFunction) => {
  const { page = 1, pageSize = 10, searchQuery, sortDirection, is_active = '', status = '' } = req.query
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await surveyListUseCase(
        Number(page),
        Number(pageSize),
        searchQuery as string,
        sortDirection as string,
        is_active as string,
        status as string,
        MySqlSurveyRepository,
        transaction,
      )
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const getSurveyController = async (req: Request, res: Response, next: NextFunction) => {
  const id = Number(req.params.id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await getSingleSurveyUseCase(
        id,
        MySqlSurveyRepository,
        MySqlSurveyQuestionAssignmentRepository,
        MySqlSurveyAdministrationRepository,
        MySqlSurveyParticipantRepository,
        MySqlSurveyResponseRepository,
        transaction,
      )
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const surveyDeleteController = async (req: Request, res: Response, next: NextFunction) => {
  const id = Number(req.params.id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await surveyDeleteUseCase(
        id,
        MySqlSurveyRepository,
        MySqlSurveyQuestionAssignmentRepository,
        MySqlSurveyAdministrationRepository,
        MySqlSurveyParticipantRepository,
        MySqlSurveyResponseRepository,
        transaction,
      )
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}
