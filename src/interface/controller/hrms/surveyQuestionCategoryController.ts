import { NextFunction, Request, Response } from 'express'
import { ParamsDictionary } from 'express-serve-static-core'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import { successResponse } from '@/infrastructure/helpers/response'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import {
  getSingleSurveyQuestionCategoryUseCase,
  surveyQuestionCategoryActiveListUseCase,
  surveyQuestionCategoryCreateUseCase,
  surveyQuestionCategoryDeleteUseCase,
  surveyQuestionCategoryEditUseCase,
  surveyQuestionCategoryListUseCase,
} from '@/application/useCase/hrms/surveyQuestionCategoryUseCase'
import { MySqlSurveyQuestionCategoryRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlSurveyQuestionCategoryRepository'
import { MySqlSurveyQuestionRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlSurveyQuestionRepository'
import {
  GetApiV1HrmsSurveyCategoriesParams,
  PostApiV1HrmsSurveyCategoriesBody,
  PutApiV1HrmsSurveyCategoriesIdBody,
} from '@/domain/types/models/api.schemas'

export const surveyQuestionCategoryCreateController = async (
  req: Request<ParamsDictionary, null, PostApiV1HrmsSurveyCategoriesBody>,
  res: Response,
  next: NextFunction,
) => {
  const input = req.body
  input.created_by = req?.user?.employee_id
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await surveyQuestionCategoryCreateUseCase(input, MySqlSurveyQuestionCategoryRepository, transaction)
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const surveyQuestionCategoryEditController = async (
  req: Request<ParamsDictionary, null, PutApiV1HrmsSurveyCategoriesIdBody>,
  res: Response,
  next: NextFunction,
) => {
  const input = req.body
  input.updated_by = req?.user?.employee_id
  const id = Number(req.params.id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await surveyQuestionCategoryEditUseCase(id, input, MySqlSurveyQuestionCategoryRepository, transaction)
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const surveyQuestionCategoryListController = async (req: Request<ParamsDictionary, unknown, unknown, GetApiV1HrmsSurveyCategoriesParams>, res: Response, next: NextFunction) => {
  const { page = 1, pageSize = 10, searchQuery, sortDirection, is_active = '' } = req.query
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await surveyQuestionCategoryListUseCase(
        Number(page),
        Number(pageSize),
        searchQuery as string,
        sortDirection as string,
        is_active as string,
        MySqlSurveyQuestionCategoryRepository,
        transaction,
      )
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const surveyQuestionCategoryActiveListController = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await surveyQuestionCategoryActiveListUseCase(MySqlSurveyQuestionCategoryRepository, transaction)
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const getSurveyQuestionCategoryController = async (req: Request, res: Response, next: NextFunction) => {
  const id = Number(req.params.id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await getSingleSurveyQuestionCategoryUseCase(id, MySqlSurveyQuestionCategoryRepository, transaction)
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const surveyQuestionCategoryDeleteController = async (req: Request, res: Response, next: NextFunction) => {
  const id = Number(req.params.id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await surveyQuestionCategoryDeleteUseCase(
        id,
        MySqlSurveyQuestionCategoryRepository,
        MySqlSurveyQuestionRepository,
        transaction,
      )
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}
