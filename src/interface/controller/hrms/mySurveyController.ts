import { NextFunction, Request, Response } from 'express'
import { ParamsDictionary } from 'express-serve-static-core'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import { successResponse } from '@/infrastructure/helpers/response'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import {
  getMySurveyUseCase,
  mySurveyListUseCase,
  saveMySurveyAnswersUseCase,
} from '@/application/useCase/hrms/mySurveyUseCase'
import { MySqlSurveyAdministrationRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlSurveyAdministrationRepository'
import { MySqlSurveyParticipantRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlSurveyParticipantRepository'
import { MySqlSurveyQuestionAssignmentRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlSurveyQuestionAssignmentRepository'
import { MySqlSurveyResponseRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlSurveyResponseRepository'
import {
  GetApiV1HrmsMySurveysParams,
  PutApiV1HrmsMySurveysIdAnswersBody,
} from '@/domain/types/models/api.schemas'

export const mySurveyListController = async (req: Request<ParamsDictionary, unknown, unknown, GetApiV1HrmsMySurveysParams>, res: Response, next: NextFunction) => {
  const { page = 1, pageSize = 10, search = '' } = req.query
  const employeeId = Number(req?.user?.employee_id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await mySurveyListUseCase(
        employeeId,
        Number(page),
        Number(pageSize),
        String(search).trim(),
        MySqlSurveyAdministrationRepository,
        MySqlSurveyParticipantRepository,
        MySqlSurveyQuestionAssignmentRepository,
        MySqlSurveyResponseRepository,
        transaction,
      )
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const getMySurveyController = async (req: Request, res: Response, next: NextFunction) => {
  const administrationId = Number(req.params.id)
  const employeeId = Number(req?.user?.employee_id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await getMySurveyUseCase(
        administrationId,
        employeeId,
        MySqlSurveyAdministrationRepository,
        MySqlSurveyParticipantRepository,
        MySqlSurveyQuestionAssignmentRepository,
        MySqlSurveyResponseRepository,
        transaction,
      )
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const saveMySurveyAnswersController = async (
  req: Request<ParamsDictionary, null, PutApiV1HrmsMySurveysIdAnswersBody>,
  res: Response,
  next: NextFunction,
) => {
  const input = req.body
  const administrationId = Number(req.params.id)
  const employeeId = Number(req?.user?.employee_id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await saveMySurveyAnswersUseCase(
        administrationId,
        employeeId,
        input,
        MySqlSurveyAdministrationRepository,
        MySqlSurveyParticipantRepository,
        MySqlSurveyQuestionAssignmentRepository,
        MySqlSurveyResponseRepository,
        transaction,
      )
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}
