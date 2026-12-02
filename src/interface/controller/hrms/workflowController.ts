import { NextFunction, Request, Response } from 'express'
import { ParamsDictionary } from 'express-serve-static-core'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import { successResponse } from '@/infrastructure/helpers/response'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import {
  getSingleWorkflowUseCase,
  workflowActiveListUseCase,
  workflowCreateUseCase,
  workflowDeleteUseCase,
  workflowEditUseCase,
  workflowListUseCase,
} from '@/application/useCase/hrms/workflowUseCase'
import { MySqlWorkflowRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlWorkflowRepository'
import {
  PostApiV1HrmsWorkflowsBody,
  PutApiV1HrmsWorkflowsIdBody,
} from '@/domain/types/models/api.schemas'

export const workflowCreateController = async (
  req: Request<ParamsDictionary, null, PostApiV1HrmsWorkflowsBody>,
  res: Response,
  next: NextFunction,
) => {
  const input = req.body
  input.created_by = req?.user?.employee_id
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await workflowCreateUseCase(
        input,
        MySqlWorkflowRepository,
        transaction,
      )
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const workflowEditController = async (
  req: Request<ParamsDictionary, null, PutApiV1HrmsWorkflowsIdBody>,
  res: Response,
  next: NextFunction,
) => {
  const input = req.body
  input.updated_by = req?.user?.employee_id
  const id = Number(req.params.id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await workflowEditUseCase(
        id,
        input,
        MySqlWorkflowRepository,
        transaction,
      )
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const workflowListController = async (req: Request, res: Response, next: NextFunction) => {
  const { page = 1, pageSize = 10, searchQuery, sortDirection, is_active = '' } = req.query
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await workflowListUseCase(
        parseInt(page as string),
        parseInt(pageSize as string),
        searchQuery as string,
        sortDirection as string,
        is_active as string,
        MySqlWorkflowRepository,
        transaction,
      )
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const workflowActiveListController = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await workflowActiveListUseCase(MySqlWorkflowRepository, transaction)
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const getWorkflowController = async (req: Request, res: Response, next: NextFunction) => {
  const id = Number(req.params.id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await getSingleWorkflowUseCase(id, MySqlWorkflowRepository, transaction)
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const workflowDeleteController = async (req: Request, res: Response, next: NextFunction) => {
  const id = Number(req.params.id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await workflowDeleteUseCase(id, MySqlWorkflowRepository, transaction)
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}
