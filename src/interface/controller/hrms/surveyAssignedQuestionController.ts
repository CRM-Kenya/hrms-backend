import { NextFunction, Request, Response } from 'express'
import { ParamsDictionary } from 'express-serve-static-core'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import { successResponse } from '@/infrastructure/helpers/response'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import {
  surveyAssignedQuestionAddUseCase,
  surveyAssignedQuestionCompulsoryUseCase,
  surveyAssignedQuestionCopyUseCase,
  surveyAssignedQuestionListUseCase,
  surveyAssignedQuestionOrderUseCase,
  surveyAssignedQuestionRemoveUseCase,
} from '@/application/useCase/hrms/surveyAssignedQuestionUseCase'
import { MySqlSurveyRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlSurveyRepository'
import { MySqlSurveyQuestionRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlSurveyQuestionRepository'
import { MySqlSurveyQuestionAssignmentRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlSurveyQuestionAssignmentRepository'
import { MySqlSurveyResponseRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlSurveyResponseRepository'
import {
  PostApiV1HrmsSurveysIdQuestionsBody,
  PostApiV1HrmsSurveysIdQuestionsCopyBody,
  PutApiV1HrmsSurveysIdQuestionsOrderBody,
  PutApiV1HrmsSurveysIdQuestionsQuestionIdBody,
} from '@/domain/types/models/api.schemas'

export const surveyAssignedQuestionListController = async (req: Request, res: Response, next: NextFunction) => {
  const surveyId = Number(req.params.id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await surveyAssignedQuestionListUseCase(
        surveyId,
        MySqlSurveyRepository,
        MySqlSurveyQuestionAssignmentRepository,
        transaction,
      )
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const surveyAssignedQuestionAddController = async (
  req: Request<ParamsDictionary, null, PostApiV1HrmsSurveysIdQuestionsBody>,
  res: Response,
  next: NextFunction,
) => {
  const input = req.body
  input.created_by = req?.user?.employee_id
  const surveyId = Number(req.params.id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await surveyAssignedQuestionAddUseCase(
        surveyId,
        input,
        MySqlSurveyRepository,
        MySqlSurveyQuestionRepository,
        MySqlSurveyQuestionAssignmentRepository,
        transaction,
      )
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const surveyAssignedQuestionCopyController = async (
  req: Request<ParamsDictionary, null, PostApiV1HrmsSurveysIdQuestionsCopyBody>,
  res: Response,
  next: NextFunction,
) => {
  const input = req.body
  input.created_by = req?.user?.employee_id
  const surveyId = Number(req.params.id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await surveyAssignedQuestionCopyUseCase(
        surveyId,
        input,
        MySqlSurveyRepository,
        MySqlSurveyQuestionAssignmentRepository,
        transaction,
      )
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const surveyAssignedQuestionOrderController = async (
  req: Request<ParamsDictionary, null, PutApiV1HrmsSurveysIdQuestionsOrderBody>,
  res: Response,
  next: NextFunction,
) => {
  const input = req.body
  input.updated_by = req?.user?.employee_id
  const surveyId = Number(req.params.id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await surveyAssignedQuestionOrderUseCase(
        surveyId,
        input,
        MySqlSurveyRepository,
        MySqlSurveyQuestionAssignmentRepository,
        transaction,
      )
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const surveyAssignedQuestionCompulsoryController = async (
  req: Request<ParamsDictionary, null, PutApiV1HrmsSurveysIdQuestionsQuestionIdBody>,
  res: Response,
  next: NextFunction,
) => {
  const surveyId = Number(req.params.id)
  const questionId = Number(req.params.question_id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await surveyAssignedQuestionCompulsoryUseCase(
        surveyId,
        questionId,
        req.body,
        MySqlSurveyRepository,
        MySqlSurveyQuestionAssignmentRepository,
        transaction,
      )
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const surveyAssignedQuestionRemoveController = async (req: Request, res: Response, next: NextFunction) => {
  const surveyId = Number(req.params.id)
  const questionId = Number(req.params.question_id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await surveyAssignedQuestionRemoveUseCase(
        surveyId,
        questionId,
        MySqlSurveyRepository,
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
