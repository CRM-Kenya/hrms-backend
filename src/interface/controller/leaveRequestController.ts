import { ParsedQs } from 'qs'
import { NextFunction, Request, Response } from 'express'
import { ParamsDictionary } from 'express-serve-static-core'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import {
  GetApiV1HrmsLeaveDashboardParams,
  GetApiV1HrmsLeaveMyApprovalsParams,
  GetApiV1HrmsLeaveMyTeamLeaveParams,
  GetApiV1HrmsLeaveReliefRequestsParams,
  GetApiV1HrmsLeaveRequestsParams,
  GetApiV1HrmsLeaveResumptionRequestsParams,
  GetApiV1LeaveRequestAllParams,
  GetApiV1LeaveRequestParams,
  PostApiV1HrmsLeaveHistoryBulkUploadBody,
  PostApiV1HrmsLeaveHistoryBulkUploadParams,
  PostApiV1HrmsLeaveMyRequestsBody,
  PostApiV1HrmsLeaveMyRequestsRoutingCheckBody,
  PostApiV1LeaveRequestBody,
  PutApiV1HrmsLeaveMyRequestsIdBody,
  PutApiV1LeaveRequestIdBody,
} from '@/domain/types/models/api.schemas'
import { successResponse } from '@/infrastructure/helpers/response'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'

import {
  getAllLeaveRequest,
  getLeaveRequestCountsUseCase,
  getSingleRequestUseCase,
  leaveReqCreateUseCase,
  leaveReqEditUseCase,
  leaveReqListUseCase,
} from '@/application/useCase/leaveRequestUseCase'
import { mySqlLeaveRequestRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlLeaveRequestRepository'
import { LeaveRequest } from '@/infrastructure/orm/sqlize/models/LeaveRequest'
import { mysqlDateFormat } from '@/infrastructure/configs/constants/commonConstant'
import dayjs from 'dayjs'
import { MySqlEmployeeRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlEmployeeReferenceRepository'
import { MySqlNotificationTemplatesRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlNotificationTemplatesRepository'
import { mySqlLeaveBalanceRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlLeaveBalanceRepository'
import {
  applyForLeaveUseCase,
  approveLeaveRequestUseCase,
  calculateLeaveRequestUseCase,
  leaveRoutingPreviewUseCase,
  cancelLeaveRequestUseCase,
  editMyLeaveRequestUseCase,
  declineLeaveRequestUseCase,
  decideLeaveResumptionUseCase,
  editReliefOfficerUseCase,
  leaveDashboardUseCase,
  leaveHistoryBulkTemplateUseCase,
  leaveHistoryBulkUploadUseCase,
  leaveRequestAdminListUseCase,
  leaveRequestApprovalsUseCase,
  leaveRequestDetailsUseCase,
  leaveResumptionListUseCase,
  myTeamLeaveUseCase,
  myEligibleLeavePoliciesUseCase,
  myLeaveApprovalsUseCase,
  myLeaveRequestListUseCase,
  myReliefRequestsUseCase,
  nudgeLeaveRequestUseCase,
  rerouteLeaveRequestUseCase,
  respondReliefRequestUseCase,
  submitLeaveResumptionUseCase,
  TLeaveRequestListQuery,
} from '@/application/useCase/leaveRequestUseCase'
import {
  PostApiV1HrmsLeaveMyRequestsCalculateBody,
  PutApiV1HrmsLeaveMyRequestsIdCancelBody,
  PutApiV1HrmsLeaveMyRequestsIdResumptionBody,
  PutApiV1HrmsLeaveReliefRequestsIdBody,
  PutApiV1HrmsLeaveRequestsIdApproveBody,
  PutApiV1HrmsLeaveRequestsIdDeclineBody,
  PutApiV1HrmsLeaveRequestsIdReRouteBody,
  PutApiV1HrmsLeaveRequestsIdReliefOfficerBody,
  PutApiV1HrmsLeaveResumptionRequestsIdBody,
} from '@/domain/types/models/api.schemas'
import { leaveApplySchema, leaveEditSchema } from '../validation/leaveRequestSchema'
import { isDryRun, leaveDeps, queryNumber, runLeaveUseCase } from './hrms/leaveDeps'

export const leaveRequestCreateController = async (
  req: Request<ParamsDictionary, null, PostApiV1LeaveRequestBody>,
  res: Response<void>,
  next: NextFunction,
) => {
  const input = req.body
  input.emp_id = req?.user?.employee_id
  input.created_by = req?.user?.employee_id
  // const code = await getNextCode();
  // input.code = code;
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        // B107: a request with a leave policy follows the policy rules and approval workflow
        if (input.policy_id) {
          const { value } = leaveApplySchema.validate(input, { allowUnknown: true, stripUnknown: true })
          return await applyForLeaveUseCase(
            { employeeId: req.user.employee_id, body: value, files: filesOf(req), createdBy: req.user.employee_id },
            leaveDeps,
            transaction,
          )
        }
        return await leaveReqCreateUseCase(
          input,
          mySqlLeaveRequestRepository,
          req?.files,
          transaction,
          MySqlEmployeeRepository,
          MySqlNotificationTemplatesRepository,
        )
      },
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const leaveRequestEditController = async (
  req: Request<ParamsDictionary, null, PutApiV1LeaveRequestIdBody>,
  res: Response<any>,
  next: NextFunction,
) => {
  const input = req.body
  input.updated_by = req?.user?.employee_id
  const requestId: number = Number(req?.params?.id)

  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await leaveReqEditUseCase(
          requestId,
          input,
          mySqlLeaveRequestRepository,
          req?.files,
          transaction,
          MySqlEmployeeRepository,
          MySqlNotificationTemplatesRepository,
          mySqlLeaveBalanceRepository, // Pass leave balance repository
        )
      },
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const leaveRequestListController = async (
  req: Request<ParamsDictionary, unknown, unknown, GetApiV1LeaveRequestParams>,
  res: Response<LeaveRequest[]>,
  next: NextFunction,
) => {
  const {
    page = 1,
    pageSize = 10,
    searchQuery,
    sortDirection,
    emp_id,
    approver_id,
    start_date,
    end_date,
  } = req.query
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await leaveReqListUseCase(
          Number(page),
          Number(pageSize),
          searchQuery as {},
          sortDirection as string,
          mySqlLeaveRequestRepository,
          start_date as string,
          end_date as string,
          transaction,
          emp_id ? Number(emp_id) : undefined,
          approver_id ? Number(approver_id) : undefined,
        )
      },
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const getLeaveRequestController = async (
  req: Request<ParamsDictionary, null, null>,
  res: Response<LeaveRequest>,
  next: NextFunction,
) => {
  const { id } = req.params
  try {
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await getSingleRequestUseCase(
          parseInt(id as string),
          mySqlLeaveRequestRepository,
          transaction,
        )
      },
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const getLeaveRequestCountsController = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const emp_id = req?.user?.employee_id
    const start_date = req?.query?.start_date
      ? new Date(req.query.start_date as string)
      : undefined
    const end_date = req?.query?.end_date
      ? new Date(req.query.end_date as string)
      : undefined
    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await getLeaveRequestCountsUseCase(
          mySqlLeaveRequestRepository,
          transaction,
          emp_id,
          start_date,
          end_date,
        )
      },
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const getAllLeaveRequestController = async (
  req: Request<ParamsDictionary, unknown, unknown, GetApiV1LeaveRequestAllParams>,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { emp_id, start_date, end_date } = req.query

    const startDate = start_date
      ? dayjs(start_date as string).format(mysqlDateFormat)
      : undefined
    const endDate = end_date
      ? dayjs(end_date as string).format(mysqlDateFormat)
      : undefined
    // if (!emp_id || !start_date || !end_date) {
    //   return res.status(StatusCodes.BAD_REQUEST).json({
    //     message: 'emp_id, start_date, and end_date are required',
    //   })
    // }

    const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
      async (transaction) => {
        return await getAllLeaveRequest(
          mySqlLeaveRequestRepository,
          Number(emp_id),
          String(startDate),
          String(endDate),
          transaction,
        )
      },
    )

    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

/* ------------------------------ B107 HRMS leave (/api/v1/hrms/leave) ------------------------------ */

/** Files of the multipart field `files` (upload.fields) */
const filesOf = (req: Pick<Request, 'files'>) =>
  ((req.files as { files?: Express.Multer.File[] } | undefined)?.files ?? []) as Express.Multer.File[]

const employeeIdOf = (req: Pick<Request, 'user'>) => Number(req?.user?.employee_id)

const listQueryOf = (query: Record<string, unknown>): TLeaveRequestListQuery => ({
  page: parseInt((query.page as string) ?? '1') || 1,
  pageSize: parseInt((query.pageSize as string) ?? '10') || 10,
  searchQuery: query.searchQuery as string,
  sortDirection: query.sortDirection as string,
  employee_id: queryNumber(query.employee_id),
  policy_id: queryNumber(query.policy_id),
  status_id: queryNumber(query.status_id),
  department_id: queryNumber(query.department_id),
  start_date: (query.start_date as string) || undefined,
  end_date: (query.end_date as string) || undefined,
  search: (query.search as string) || undefined,
  has_allowance: queryNumber(query.has_allowance) as GetApiV1HrmsLeaveRequestsParams['has_allowance'],
})

export const leaveDashboardController = (req: Request<ParamsDictionary, unknown, unknown, GetApiV1HrmsLeaveDashboardParams>, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (transaction) =>
    leaveDashboardUseCase(queryNumber(req.query.year) ?? new Date().getFullYear(), leaveDeps, transaction),
  )

export const leaveRequestAdminListController = (req: Request<ParamsDictionary, unknown, unknown, GetApiV1HrmsLeaveRequestsParams>, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (transaction) => leaveRequestAdminListUseCase(listQueryOf(req.query), leaveDeps, transaction))

export const leaveRequestDetailsController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (transaction) => leaveRequestDetailsUseCase(Number(req.params.id), employeeIdOf(req), leaveDeps, transaction))

export const leaveRequestApprovalsController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (transaction) => leaveRequestApprovalsUseCase(Number(req.params.id), employeeIdOf(req), leaveDeps, transaction))

export const leaveRequestApproveController = (
  req: Request<ParamsDictionary, null, PutApiV1HrmsLeaveRequestsIdApproveBody>,
  res: Response,
  next: NextFunction,
) =>
  runLeaveUseCase(res, next, (transaction) =>
    approveLeaveRequestUseCase(Number(req.params.id), { actorId: employeeIdOf(req), comment: req.body.comment }, leaveDeps, transaction),
  )

export const leaveRequestDeclineController = (
  req: Request<ParamsDictionary, null, PutApiV1HrmsLeaveRequestsIdDeclineBody>,
  res: Response,
  next: NextFunction,
) =>
  runLeaveUseCase(res, next, (transaction) =>
    declineLeaveRequestUseCase(Number(req.params.id), { actorId: employeeIdOf(req), comment: req.body.comment }, leaveDeps, transaction),
  )

export const leaveRequestRerouteController = (
  req: Request<ParamsDictionary, null, PutApiV1HrmsLeaveRequestsIdReRouteBody>,
  res: Response,
  next: NextFunction,
) =>
  runLeaveUseCase(res, next, (transaction) =>
    rerouteLeaveRequestUseCase(Number(req.params.id), { ...req.body, actorId: employeeIdOf(req) }, leaveDeps, transaction),
  )

export const leaveRequestNudgeController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (transaction) => nudgeLeaveRequestUseCase(Number(req.params.id), employeeIdOf(req), leaveDeps, transaction))

export const leaveRequestReliefOfficerController = (
  req: Request<ParamsDictionary, null, PutApiV1HrmsLeaveRequestsIdReliefOfficerBody>,
  res: Response,
  next: NextFunction,
) =>
  runLeaveUseCase(res, next, (transaction) =>
    editReliefOfficerUseCase(Number(req.params.id), { ...req.body, actorId: employeeIdOf(req) }, leaveDeps, transaction),
  )

export const myLeavePoliciesController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (transaction) => myEligibleLeavePoliciesUseCase(employeeIdOf(req), leaveDeps, transaction))

export const myLeaveCalculateController = (
  req: Request<ParamsDictionary, null, PostApiV1HrmsLeaveMyRequestsCalculateBody>,
  res: Response,
  next: NextFunction,
) => runLeaveUseCase(res, next, (transaction) => calculateLeaveRequestUseCase(employeeIdOf(req), req.body, leaveDeps, transaction))

export const myLeaveRoutingCheckController = (req: Request<ParamsDictionary, unknown, PostApiV1HrmsLeaveMyRequestsRoutingCheckBody, ParsedQs>, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (transaction) =>
    leaveRoutingPreviewUseCase(employeeIdOf(req), { policy_id: Number(req.body.policy_id), duration: Number(req.body.duration) }, leaveDeps, transaction),
  )

export const myLeaveApplyController = (req: Request<ParamsDictionary, unknown, PostApiV1HrmsLeaveMyRequestsBody, ParsedQs>, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (transaction) => {
    // multipart values are text: use the converted values of the schema
    const { value } = leaveApplySchema.validate(req.body, { allowUnknown: true, stripUnknown: true })
    return applyForLeaveUseCase(
      { employeeId: employeeIdOf(req), body: { ...value, relief_officer_id: value.relief_officer_id || undefined }, files: filesOf(req), createdBy: employeeIdOf(req) },
      leaveDeps,
      transaction,
    )
  })

export const myLeaveEditController = (req: Request<ParamsDictionary, null, PutApiV1HrmsLeaveMyRequestsIdBody>, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (transaction) => {
    // multipart values are text: use the converted values of the schema
    const { value } = leaveEditSchema.validate({ ...req.body, id: req.params.id }, { allowUnknown: true, stripUnknown: true })
    const { id, ...body } = value
    return editMyLeaveRequestUseCase(
      Number(id),
      { actorId: employeeIdOf(req), body: { ...body, relief_officer_id: body.relief_officer_id || undefined }, files: filesOf(req) },
      leaveDeps,
      transaction,
    )
  })

export const myLeaveRequestListController = (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (transaction) => myLeaveRequestListUseCase(employeeIdOf(req), listQueryOf(req.query), leaveDeps, transaction))

export const myLeaveCancelController = (
  req: Request<ParamsDictionary, null, PutApiV1HrmsLeaveMyRequestsIdCancelBody>,
  res: Response,
  next: NextFunction,
) =>
  runLeaveUseCase(res, next, (transaction) =>
    cancelLeaveRequestUseCase(Number(req.params.id), { actorId: employeeIdOf(req), reason: req.body.reason }, leaveDeps, transaction),
  )

export const myLeaveResumptionController = (
  req: Request<ParamsDictionary, null, PutApiV1HrmsLeaveMyRequestsIdResumptionBody>,
  res: Response,
  next: NextFunction,
) =>
  runLeaveUseCase(res, next, (transaction) =>
    submitLeaveResumptionUseCase(Number(req.params.id), { ...req.body, actorId: employeeIdOf(req) }, leaveDeps, transaction),
  )

export const myLeaveApprovalsController = (req: Request<ParamsDictionary, unknown, unknown, GetApiV1HrmsLeaveMyApprovalsParams>, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (transaction) =>
    myLeaveApprovalsUseCase(
      employeeIdOf(req),
      { page: queryNumber(req.query.page) ?? 1, pageSize: queryNumber(req.query.pageSize) ?? 10, entity_type: (req.query.entity_type as GetApiV1HrmsLeaveMyApprovalsParams['entity_type']) || undefined },
      leaveDeps,
      transaction,
    ),
  )

export const reliefRequestListController = (req: Request<ParamsDictionary, unknown, unknown, GetApiV1HrmsLeaveReliefRequestsParams>, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (transaction) =>
    myReliefRequestsUseCase(
      employeeIdOf(req),
      {
        page: queryNumber(req.query.page) ?? 1,
        pageSize: queryNumber(req.query.pageSize) ?? 10,
        relief_officer_status: (req.query.relief_officer_status as GetApiV1HrmsLeaveReliefRequestsParams['relief_officer_status']) || undefined,
      },
      leaveDeps,
      transaction,
    ),
  )

export const reliefRequestRespondController = (
  req: Request<ParamsDictionary, null, PutApiV1HrmsLeaveReliefRequestsIdBody>,
  res: Response,
  next: NextFunction,
) =>
  runLeaveUseCase(res, next, (transaction) =>
    respondReliefRequestUseCase(Number(req.params.id), { ...req.body, actorId: employeeIdOf(req) }, leaveDeps, transaction),
  )

export const resumptionRequestListController = (req: Request<ParamsDictionary, unknown, unknown, GetApiV1HrmsLeaveResumptionRequestsParams>, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (transaction) =>
    leaveResumptionListUseCase(
      {
        page: queryNumber(req.query.page) ?? 1,
        pageSize: queryNumber(req.query.pageSize) ?? 10,
        resumption_status: (req.query.resumption_status as GetApiV1HrmsLeaveResumptionRequestsParams['resumption_status']) || undefined,
        employee_id: queryNumber(req.query.employee_id),
      },
      employeeIdOf(req),
      leaveDeps,
      transaction,
    ),
  )

export const resumptionRequestDecideController = (
  req: Request<ParamsDictionary, null, PutApiV1HrmsLeaveResumptionRequestsIdBody>,
  res: Response,
  next: NextFunction,
) =>
  runLeaveUseCase(res, next, (transaction) =>
    decideLeaveResumptionUseCase(Number(req.params.id), { ...req.body, actorId: employeeIdOf(req) }, leaveDeps, transaction),
  )

export const leaveHistoryBulkUploadController = (req: Request<ParamsDictionary, unknown, PostApiV1HrmsLeaveHistoryBulkUploadBody, PostApiV1HrmsLeaveHistoryBulkUploadParams>, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (transaction) =>
    leaveHistoryBulkUploadUseCase(
      req.file,
      { dryRun: isDryRun(req.query.dry_run), organizationId: Number(req.body?.organization_id), userId: employeeIdOf(req) },
      leaveDeps,
      transaction,
    ),
  )

export const leaveHistoryBulkTemplateController = (_req: Request, res: Response, next: NextFunction) => {
  try {
    const { fileName, content } = leaveHistoryBulkTemplateUseCase()
    res.setHeader('Content-Type', 'text/csv; charset=utf-8')
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`)
    res.status(StatusCodes.OK).send(content)
  } catch (error) {
    next(error)
  }
}

/** Self Service dashboard: approved leave of the employee's department (names and dates only) */
export const myTeamLeaveController = (req: Request<ParamsDictionary, unknown, unknown, GetApiV1HrmsLeaveMyTeamLeaveParams>, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (transaction) =>
    myTeamLeaveUseCase(
      employeeIdOf(req),
      { start_date: (req.query.start_date as string) || undefined, end_date: (req.query.end_date as string) || undefined },
      leaveDeps,
      transaction,
    ),
  )
