import { ParsedQs } from 'qs'
import { NextFunction, Request, Response } from 'express'
import { Transaction } from 'sequelize'
import { ParamsDictionary } from 'express-serve-static-core'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import { successResponse } from '@/infrastructure/helpers/response'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import {
  assignAdminHrmsAccessByEmployeeUseCase,
  assignAdminHrmsAccessCreateUseCase,
  assignAdminHrmsAccessDeleteUseCase,
  assignAdminHrmsAccessEditUseCase,
  assignAdminHrmsAccessListUseCase,
  getSingleAssignAdminHrmsAccessUseCase,
  hrmsAdminCopyUseCase,
  hrmsAdminDeleteUseCase,
  hrmsAdminDetailUseCase,
  hrmsAdminListUseCase,
  hrmsAdminSaveUseCase,
} from '@/application/useCase/hrms/assignAdminHrmsAccessUseCase'
import { adminListExportUseCase, ADMIN_LIST_MAIL_SUBJECT, adminListMailHtml } from '@/application/useCase/hrms/adminListExportUseCase'
import { sendEmail } from '@/application/utils/common/mailer'
import { env } from '@/infrastructure/env/env'
import { logger } from '@/infrastructure/helpers/logger'
import { MySqlAssignAdminHrmsAccessRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlAssignAdminHrmsAccessRepository'
import { MySqlHrmsRoleRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlHrmsRoleRepository'
import {
  GetApiV1HrmsAdminAccessAdminsParams,
  GetApiV1HrmsAdminAccessParams,
  PostApiV1HrmsAdminAccessAdminsEmployeeIdCopyBody,
  PostApiV1HrmsAdminAccessBody,
  PutApiV1HrmsAdminAccessAdminsEmployeeIdBody,
  PutApiV1HrmsAdminAccessIdBody,
} from '@/domain/types/models/api.schemas'

export const assignAdminHrmsAccessCreateController = async (
  req: Request<ParamsDictionary, null, PostApiV1HrmsAdminAccessBody>,
  res: Response,
  next: NextFunction,
) => {
  const input = req.body
  input.created_by = req?.user?.employee_id
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await assignAdminHrmsAccessCreateUseCase(
        input,
        MySqlAssignAdminHrmsAccessRepository,
        MySqlHrmsRoleRepository,
        transaction,
      )
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const assignAdminHrmsAccessEditController = async (
  req: Request<ParamsDictionary, null, PutApiV1HrmsAdminAccessIdBody>,
  res: Response,
  next: NextFunction,
) => {
  const input = req.body
  input.updated_by = req?.user?.employee_id
  const id = Number(req.params.id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await assignAdminHrmsAccessEditUseCase(
        id,
        input,
        MySqlAssignAdminHrmsAccessRepository,
        MySqlHrmsRoleRepository,
        transaction,
      )
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const assignAdminHrmsAccessListController = async (req: Request<ParamsDictionary, unknown, unknown, GetApiV1HrmsAdminAccessParams>, res: Response, next: NextFunction) => {
  const { page = 1, pageSize = 10, searchQuery, sortDirection, roles_id = '' } = req.query
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await assignAdminHrmsAccessListUseCase(
        Number(page),
        Number(pageSize),
        searchQuery as string,
        sortDirection as string,
        roles_id as string,
        MySqlAssignAdminHrmsAccessRepository,
        transaction,
      )
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const getAssignAdminHrmsAccessController = async (req: Request, res: Response, next: NextFunction) => {
  const id = Number(req.params.id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await getSingleAssignAdminHrmsAccessUseCase(id, MySqlAssignAdminHrmsAccessRepository, transaction)
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const assignAdminHrmsAccessByEmployeeController = async (req: Request, res: Response, next: NextFunction) => {
  const employeeId = Number(req.params.employee_id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await assignAdminHrmsAccessByEmployeeUseCase(employeeId, MySqlAssignAdminHrmsAccessRepository, transaction)
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const assignAdminHrmsAccessDeleteController = async (req: Request, res: Response, next: NextFunction) => {
  const id = Number(req.params.id)
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
      return await assignAdminHrmsAccessDeleteUseCase(id, MySqlAssignAdminHrmsAccessRepository, transaction)
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

/* System Control > Admins */
const runAdminUseCase = async <R>(res: Response, next: NextFunction, run: (transaction: Transaction) => Promise<R>) => {
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(run)
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const hrmsAdminListController = (req: Request<ParamsDictionary, unknown, unknown, GetApiV1HrmsAdminAccessAdminsParams>, res: Response, next: NextFunction) =>
  runAdminUseCase(res, next, (transaction) =>
    hrmsAdminListUseCase(
      {
        page: Number(req.query.page) || 1,
        pageSize: Number(req.query.pageSize) || 20,
        search: (req.query.search as string) || undefined,
      },
      MySqlAssignAdminHrmsAccessRepository,
      transaction,
    ),
  )

export const hrmsAdminDetailController = (req: Request, res: Response, next: NextFunction) =>
  runAdminUseCase(res, next, (transaction) =>
    hrmsAdminDetailUseCase(Number(req.params.employee_id), MySqlAssignAdminHrmsAccessRepository, transaction),
  )

export const hrmsAdminSaveController = (
  req: Request<ParamsDictionary, null, PutApiV1HrmsAdminAccessAdminsEmployeeIdBody>,
  res: Response,
  next: NextFunction,
) =>
  runAdminUseCase(res, next, (transaction) =>
    hrmsAdminSaveUseCase(
      Number(req.params.employee_id),
      { assignments: req.body.assignments, created_by: req.user?.employee_id },
      MySqlAssignAdminHrmsAccessRepository,
      MySqlHrmsRoleRepository,
      transaction,
    ),
  )

export const hrmsAdminDeleteController = (req: Request, res: Response, next: NextFunction) =>
  runAdminUseCase(res, next, (transaction) =>
    hrmsAdminDeleteUseCase(Number(req.params.employee_id), MySqlAssignAdminHrmsAccessRepository, transaction),
  )

export const hrmsAdminCopyController = (req: Request<ParamsDictionary, unknown, PostApiV1HrmsAdminAccessAdminsEmployeeIdCopyBody, ParsedQs>, res: Response, next: NextFunction) =>
  runAdminUseCase(res, next, (transaction) =>
    hrmsAdminCopyUseCase(
      Number(req.params.employee_id),
      { target_employee_ids: req.body.target_employee_ids, mode: req.body.mode ?? 'merge', created_by: req.user?.employee_id },
      MySqlAssignAdminHrmsAccessRepository,
      MySqlHrmsRoleRepository,
      transaction,
    ),
  )

/**
 * POST /hrms/admin-access/admins/export: builds the admin list report and e-mails it (CSV attached) to the
 * employee who asked for it. The answer comes at once; the mail is sent in the background.
 */
export const hrmsAdminExportController = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const report = await MySQLCommonRepository.wrapInWorkUnitCtx((transaction) =>
      adminListExportUseCase(Number(req.user?.employee_id), (req.body?.search as string) || undefined, transaction),
    )
    const sender = process.env['HR_SENDER_EMAIL'] || env.DEFAULT_SENDER_EMAIL_PROJECT || ''
    void sendEmail(sender, [report.email], ADMIN_LIST_MAIL_SUBJECT, adminListMailHtml(report.generatedAt), [
      { filename: 'admin_list_report.csv', content: Buffer.from(report.csv, 'utf-8').toString('base64'), contentType: 'text/csv' },
    ]).catch((error) => logger.error(`Admin list export mail to ${report.email} failed: ${error instanceof Error ? error.message : error}`))
    successResponse(res, StatusCodes.OK, { success: true, email: report.email, admins: report.count })
  } catch (error) {
    next(error)
  }
}
