import { NextFunction, Request, Response } from 'express'
import { ParamsDictionary } from 'express-serve-static-core'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import { successResponse } from '@/infrastructure/helpers/response'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import {
  getSingleSurveyQuestionUseCase,
  surveyQuestionActiveListUseCase,
  surveyQuestionCreateUseCase,
  surveyQuestionDeleteUseCase,
  surveyQuestionEditUseCase,
  surveyQuestionListUseCase,
} from '@/application/useCase/hrms/surveyQuestionUseCase'
import { MySqlSurveyQuestionRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlSurveyQuestionRepository'
import { MySqlSurveyQuestionCategoryRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlSurveyQuestionCategoryRepository'
import { MySqlSurveyQuestionAssignmentRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlSurveyQuestionAssignmentRepository'
import { MySqlSurveyResponseRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlSurveyResponseRepository'
import {
  GetApiV1HrmsSurveyQuestionsActiveParams,
  GetApiV1HrmsSurveyQuestionsParams,
  PostApiV1HrmsSurveyQuestionsBody,
  PutApiV1HrmsSurveyQuestionsIdBody,
} from '@/domain/types/models/api.schemas'

export const surveyQuestionCreateController = async (
  req: Request<ParamsDictionary, null, PostApiV1HrmsSurveyQuestionsBody>,
  res: Response,
  next: NextFunction,
) => {
  const input = req.body
  input.created_by = req?.user?.employee_id
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await surveyQuestionCreateUseCase(
        input,
        MySqlSurveyQuestionRepository,
        MySqlSurveyQuestionCategoryRepository,
        transaction,
      )
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const surveyQuestionEditController = async (
  req: Request<ParamsDictionary, null, PutApiV1HrmsSurveyQuestionsIdBody>,
  res: Response,
  next: NextFunction,
) => {
  const input = req.body
  input.updated_by = req?.user?.employee_id
  const id = Number(req.params.id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await surveyQuestionEditUseCase(
        id,
        input,
        MySqlSurveyQuestionRepository,
        MySqlSurveyQuestionCategoryRepository,
        MySqlSurveyResponseRepository,
        transaction,
      )
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const surveyQuestionListController = async (req: Request<ParamsDictionary, unknown, unknown, GetApiV1HrmsSurveyQuestionsParams>, res: Response, next: NextFunction) => {
  const { page = 1, pageSize = 10, searchQuery, sortDirection, is_active = '', category_id = '' } = req.query
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await surveyQuestionListUseCase(
        Number(page),
        Number(pageSize),
        searchQuery as string,
        sortDirection as string,
        is_active as string,
        category_id as string,
        MySqlSurveyQuestionRepository,
        transaction,
      )
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const surveyQuestionActiveListController = async (req: Request<ParamsDictionary, unknown, unknown, GetApiV1HrmsSurveyQuestionsActiveParams>, res: Response, next: NextFunction) => {
  const categoryId = req.query.category_id ? Number(req.query.category_id) : undefined
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await surveyQuestionActiveListUseCase(categoryId, MySqlSurveyQuestionRepository, transaction)
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const getSurveyQuestionController = async (req: Request, res: Response, next: NextFunction) => {
  const id = Number(req.params.id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await getSingleSurveyQuestionUseCase(id, MySqlSurveyQuestionRepository, transaction)
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const surveyQuestionDeleteController = async (req: Request, res: Response, next: NextFunction) => {
  const id = Number(req.params.id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await surveyQuestionDeleteUseCase(
        id,
        MySqlSurveyQuestionRepository,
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
