import { ParamsDictionary } from 'express-serve-static-core'
import { NextFunction, Request, Response } from 'express'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import {
  additionalDaysBulkTemplateUseCase,
  additionalDaysBulkUploadUseCase,
  getLeaveAdjustmentUseCase,
  leaveAdjustmentBulkActionUseCase,
  leaveAdjustmentCreateUseCase,
  leaveAdjustmentDeleteUseCase,
  leaveAdjustmentEditUseCase,
  leaveAdjustmentListUseCase,
  TAdjustmentBody,
} from '@/application/useCase/hrms/leaveDayAdjustmentUseCase'
import { TLeaveAdjustmentType } from '@/application/port/mysql/hrms/mySqlLeaveDayAdjustmentRepoPort'
import {
  PostApiV1HrmsLeaveAdditionalDaysBulkActionBody,
  PostApiV1HrmsLeaveAdditionalDaysBulkUploadBody,
  PostApiV1HrmsLeaveAdditionalDaysBulkUploadParams,
} from '@/domain/types/models/api.schemas'
import { isDryRun, leaveAdjustmentDeps, queryNumber, runLeaveUseCase } from './leaveDeps'

// a request whose body and query are typed by the handler (helpers read any of them)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type TAnyReq = Request<ParamsDictionary, any, any, any>

const userOf = (req: TAnyReq) => Number(req.user?.employee_id)

/** Controllers of the Reserved, Additional and Blocked Leave Days screens (same shape, typed by the route) */
export const leaveAdjustmentControllers = (type: TLeaveAdjustmentType) => ({
  list: (req: Request, res: Response, next: NextFunction) =>
    runLeaveUseCase(res, next, (transaction) =>
      leaveAdjustmentListUseCase(
        type,
        {
          page: queryNumber(req.query.page) ?? 1,
          pageSize: queryNumber(req.query.pageSize) ?? 10,
          searchQuery: req.query.searchQuery as string,
          sortDirection: req.query.sortDirection as string,
          employee_id: queryNumber(req.query.employee_id),
          policy_id: queryNumber(req.query.policy_id),
          year: queryNumber(req.query.year),
          search: (req.query.search as string) || undefined,
        },
        leaveAdjustmentDeps,
        transaction,
      ),
    ),
  create: (req: Request, res: Response, next: NextFunction) =>
    runLeaveUseCase(res, next, (transaction) =>
      leaveAdjustmentCreateUseCase(type, req.body as TAdjustmentBody, userOf(req), leaveAdjustmentDeps, transaction),
    ),
  get: (req: Request, res: Response, next: NextFunction) =>
    runLeaveUseCase(res, next, (transaction) => getLeaveAdjustmentUseCase(type, Number(req.params.id), leaveAdjustmentDeps, transaction)),
  edit: (req: Request, res: Response, next: NextFunction) =>
    runLeaveUseCase(res, next, (transaction) =>
      leaveAdjustmentEditUseCase(type, Number(req.params.id), req.body as TAdjustmentBody, userOf(req), leaveAdjustmentDeps, transaction),
    ),
  remove: (req: Request, res: Response, next: NextFunction) =>
    runLeaveUseCase(res, next, (transaction) =>
      leaveAdjustmentDeleteUseCase(type, Number(req.params.id), userOf(req), leaveAdjustmentDeps, transaction),
    ),
  bulkAction: (req: Request, res: Response, next: NextFunction) =>
    runLeaveUseCase(res, next, (transaction) =>
      leaveAdjustmentBulkActionUseCase(type, req.body as PostApiV1HrmsLeaveAdditionalDaysBulkActionBody, userOf(req), leaveAdjustmentDeps, transaction),
    ),
})

export const additionalDaysBulkUploadController = (req: Request<ParamsDictionary, unknown, PostApiV1HrmsLeaveAdditionalDaysBulkUploadBody, PostApiV1HrmsLeaveAdditionalDaysBulkUploadParams>, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (transaction) =>
    additionalDaysBulkUploadUseCase(req.file, { dryRun: isDryRun(req.query.dry_run), userId: userOf(req) }, leaveAdjustmentDeps, transaction),
  )

export const additionalDaysBulkTemplateController = (_req: Request, res: Response, next: NextFunction) => {
  try {
    const { fileName, content } = additionalDaysBulkTemplateUseCase()
    res.setHeader('Content-Type', 'text/csv; charset=utf-8')
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`)
    res.status(StatusCodes.OK).send(content)
  } catch (error) {
    next(error)
  }
}
