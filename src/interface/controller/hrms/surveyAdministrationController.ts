import { NextFunction, Request, Response } from 'express'
import { ParamsDictionary } from 'express-serve-static-core'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import { successResponse } from '@/infrastructure/helpers/response'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import {
  getSurveyAdministrationResponsesUseCase,
  getSurveyAdministrationUseCase,
  surveyAdministrationCreateUseCase,
  surveyAdministrationDeleteUseCase,
  surveyAdministrationEditUseCase,
  surveyAdministrationListUseCase,
} from '@/application/useCase/hrms/surveyAdministrationUseCase'
import { MySqlSurveyRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlSurveyRepository'
import { MySqlSurveyAdministrationRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlSurveyAdministrationRepository'
import { MySqlSurveyParticipantRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlSurveyParticipantRepository'
import { MySqlSurveyResponseRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlSurveyResponseRepository'
import {
  PostApiV1HrmsSurveysIdAdministrationsBody,
  PutApiV1HrmsSurveysIdAdministrationsAdministrationIdBody,
} from '@/domain/types/models/api.schemas'

export const surveyAdministrationListController = async (req: Request, res: Response, next: NextFunction) => {
  const surveyId = Number(req.params.id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await surveyAdministrationListUseCase(
        surveyId,
        MySqlSurveyRepository,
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

export const getSurveyAdministrationController = async (req: Request, res: Response, next: NextFunction) => {
  const surveyId = Number(req.params.id)
  const administrationId = Number(req.params.administration_id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await getSurveyAdministrationUseCase(
        surveyId,
        administrationId,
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

export const surveyAdministrationCreateController = async (
  req: Request<ParamsDictionary, null, PostApiV1HrmsSurveysIdAdministrationsBody>,
  res: Response,
  next: NextFunction,
) => {
  const input = req.body
  input.created_by = req?.user?.employee_id
  const surveyId = Number(req.params.id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await surveyAdministrationCreateUseCase(
        surveyId,
        input,
        MySqlSurveyRepository,
        MySqlSurveyAdministrationRepository,
        MySqlSurveyParticipantRepository,
        transaction,
      )
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const surveyAdministrationEditController = async (
  req: Request<ParamsDictionary, null, PutApiV1HrmsSurveysIdAdministrationsAdministrationIdBody>,
  res: Response,
  next: NextFunction,
) => {
  const input = req.body
  input.updated_by = req?.user?.employee_id
  const surveyId = Number(req.params.id)
  const administrationId = Number(req.params.administration_id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await surveyAdministrationEditUseCase(
        surveyId,
        administrationId,
        input,
        MySqlSurveyRepository,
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

export const surveyAdministrationDeleteController = async (req: Request, res: Response, next: NextFunction) => {
  const surveyId = Number(req.params.id)
  const administrationId = Number(req.params.administration_id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await surveyAdministrationDeleteUseCase(
        surveyId,
        administrationId,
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

export const getSurveyAdministrationResponsesController = async (req: Request, res: Response, next: NextFunction) => {
  const surveyId = Number(req.params.id)
  const administrationId = Number(req.params.administration_id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await getSurveyAdministrationResponsesUseCase(
        surveyId,
        administrationId,
        MySqlSurveyAdministrationRepository,
        MySqlSurveyResponseRepository,
        transaction,
      )
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}
