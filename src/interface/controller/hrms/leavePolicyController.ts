import { NextFunction, Request, Response } from 'express'
import { ParamsDictionary } from 'express-serve-static-core'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import { successResponse } from '@/infrastructure/helpers/response'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import {
  getSingleLeavePolicyUseCase,
  leavePaygradeListUseCase,
  leavePolicyActiveListUseCase,
  leavePolicyBulkTemplateUseCase,
  leavePolicyBulkUploadUseCase,
  leavePolicyCreateUseCase,
  leavePolicyDeleteUseCase,
  leavePolicyEditUseCase,
  leavePolicyListUseCase,
  leavePolicyStatusUseCase,
} from '@/application/useCase/hrms/leavePolicyUseCase'
import { MySqlLeavePolicyRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlLeavePolicyRepository'
import { queryNumber } from './leaveDeps'
import {
  GetApiV1HrmsLeavePaygradesParams,
  GetApiV1HrmsLeavePoliciesParams,
  PostApiV1HrmsLeavePoliciesBody,
  PostApiV1HrmsLeavePoliciesBulkUploadBody,
  PostApiV1HrmsLeavePoliciesBulkUploadParams,
  PutApiV1HrmsLeavePoliciesIdBody,
  PutApiV1HrmsLeavePoliciesIdStatusBody,
} from '@/domain/types/models/api.schemas'

// a request whose body and query are typed by the handler (helpers read any of them)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type TAnyReq = Request<ParamsDictionary, any, any, any>

const isDryRun = (req: TAnyReq) => ['1', 'true'].includes(String(req.query.dry_run ?? '').toLowerCase())

export const leavePolicyCreateController = async (
  req: Request<ParamsDictionary, null, PostApiV1HrmsLeavePoliciesBody>,
  res: Response,
  next: NextFunction,
) => {
  const input = req.body
  input.created_by = req?.user?.employee_id
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await leavePolicyCreateUseCase(input, MySqlLeavePolicyRepository, transaction)
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const leavePolicyEditController = async (
  req: Request<ParamsDictionary, null, PutApiV1HrmsLeavePoliciesIdBody>,
  res: Response,
  next: NextFunction,
) => {
  const input = req.body
  input.updated_by = req?.user?.employee_id
  const id = Number(req.params.id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await leavePolicyEditUseCase(id, input, MySqlLeavePolicyRepository, transaction)
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const leavePolicyStatusController = async (
  req: Request<ParamsDictionary, null, PutApiV1HrmsLeavePoliciesIdStatusBody>,
  res: Response,
  next: NextFunction,
) => {
  const input = req.body
  input.updated_by = req?.user?.employee_id
  const id = Number(req.params.id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await leavePolicyStatusUseCase(id, input, MySqlLeavePolicyRepository, transaction)
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const leavePolicyDeleteController = async (req: Request, res: Response, next: NextFunction) => {
  const id = Number(req.params.id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await leavePolicyDeleteUseCase(id, req?.user?.employee_id, MySqlLeavePolicyRepository, transaction)
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const leavePolicyListController = async (req: Request<ParamsDictionary, unknown, unknown, GetApiV1HrmsLeavePoliciesParams>, res: Response, next: NextFunction) => {
  const { page = 1, pageSize = 10, searchQuery, sortDirection, search, is_active } = req.query
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await leavePolicyListUseCase(
        {
          page: Number(page),
          pageSize: Number(pageSize),
          searchQuery: searchQuery as string,
          sortDirection: sortDirection as string,
          search: search as string,
          is_active: queryNumber(is_active) as GetApiV1HrmsLeavePoliciesParams['is_active'],
        },
        MySqlLeavePolicyRepository,
        transaction,
      )
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const leavePolicyActiveListController = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await leavePolicyActiveListUseCase(MySqlLeavePolicyRepository, transaction)
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const getLeavePolicyController = async (req: Request, res: Response, next: NextFunction) => {
  const id = Number(req.params.id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await getSingleLeavePolicyUseCase(id, MySqlLeavePolicyRepository, transaction)
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const leavePaygradeListController = async (req: Request<ParamsDictionary, unknown, unknown, GetApiV1HrmsLeavePaygradesParams>, res: Response, next: NextFunction) => {
  const { page = 1, pageSize = 10, searchQuery, sortDirection, search } = req.query
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await leavePaygradeListUseCase(
        {
          page: Number(page),
          pageSize: Number(pageSize),
          searchQuery: searchQuery as string,
          sortDirection: sortDirection as string,
          search: search as string,
        },
        MySqlLeavePolicyRepository,
        transaction,
      )
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const leavePolicyBulkUploadController = async (req: Request<ParamsDictionary, unknown, PostApiV1HrmsLeavePoliciesBulkUploadBody, PostApiV1HrmsLeavePoliciesBulkUploadParams>, res: Response, next: NextFunction) => {
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await leavePolicyBulkUploadUseCase(
        req.file,
        { dryRun: isDryRun(req), userId: req?.user?.employee_id },
        MySqlLeavePolicyRepository,
        transaction,
      )
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const leavePolicyBulkTemplateController = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const { fileName, content } = leavePolicyBulkTemplateUseCase()
    res.setHeader('Content-Type', 'text/csv; charset=utf-8')
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`)
    res.status(StatusCodes.OK).send(content)
  } catch (error) {
    next(error)
  }
}
