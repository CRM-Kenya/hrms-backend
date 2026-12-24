import { ParamsDictionary } from 'express-serve-static-core'
import { ParsedQs } from 'qs'
import { NextFunction, Request, Response } from 'express'
import { Transaction } from 'sequelize'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import { successResponse } from '@/infrastructure/helpers/response'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import { HttpError } from '@/infrastructure/configs/commonDomains/httpError'
import { uploadFilesToS3 } from '@/application/utils/common/uploadsFiles'
import { MySqlRequisitionPolicyRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlRequisitionPolicyRepository'
import { MySqlRequisitionRequestRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlRequisitionRequestRepository'
import {
  getRequisitionPolicyUseCase,
  requisitionLookupsUseCase,
  requisitionPolicyCreateUseCase,
  requisitionPolicyDeleteUseCase,
  requisitionPolicyEditUseCase,
  requisitionPolicyListUseCase,
  TRequisitionPolicyBody,
} from '@/application/useCase/hrms/requisitionPolicyUseCase'
import {
  getRequisitionRequestUseCase,
  myRequisitionCancelUseCase,
  myRequisitionConfirmReceiptUseCase,
  myRequisitionCreateUseCase,
  myRequisitionListUseCase,
  myRequisitionPoliciesUseCase,
  myRequisitionRecallUseCase,
  requisitionCommentAddUseCase,
  requisitionCommentListUseCase,
  requisitionDashboardUseCase,
  requisitionDecisionUseCase,
  requisitionPaymentUseCase,
  requisitionRecallDecisionUseCase,
  requisitionRequestListUseCase,
  requisitionTransactionListUseCase,
  TRequisitionUploader,
} from '@/application/useCase/hrms/requisitionRequestUseCase'
import { TRequisitionPolicyType } from '@/application/port/mysql/hrms/mySqlRequisitionPolicyRepoPort'
import { TRequisitionListFilters } from '@/application/port/mysql/hrms/mySqlRequisitionRequestRepoPort'
import {
  GetApiV1HrmsRequisitionDashboardParams,
  GetApiV1HrmsRequisitionMyPoliciesParams,
  GetApiV1HrmsRequisitionMyRequestsParams,
  GetApiV1HrmsRequisitionPoliciesParams,
  GetApiV1HrmsRequisitionRequestsParams,
  GetApiV1HrmsRequisitionTransactionsParams,
  PostApiV1HrmsRequisitionMyRequestsBody,
  PostApiV1HrmsRequisitionPoliciesBody,
  PostApiV1HrmsRequisitionRequestsIdCommentsBody,
  PostApiV1HrmsRequisitionRequestsIdDecisionBody,
  PostApiV1HrmsRequisitionRequestsIdPaymentBody,
  PostApiV1HrmsRequisitionRequestsIdRecallDecisionBody,
  PutApiV1HrmsRequisitionMyRequestsIdRecallBody,
  PutApiV1HrmsRequisitionPoliciesIdBody,
} from '@/domain/types/models/api.schemas'

// a request whose body and query are typed by the handler (helpers read any of them)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type TAnyReq = Request<ParamsDictionary, any, any, any>

const policyRepo = MySqlRequisitionPolicyRepository
const requestRepo = MySqlRequisitionRequestRepository

/** runs a use case in a transaction and sends its result */
const handle =
  <B = unknown, Q = ParsedQs>(work: (req: Request<ParamsDictionary, unknown, B, Q>, transaction: Transaction) => Promise<unknown>) =>
  async (req: Request<ParamsDictionary, unknown, B, Q>, res: Response, next: NextFunction) => {
    try {
      const result = await MySQLCommonRepository.wrapInWorkUnitCtx(
        (transaction: Transaction) => work(req, transaction),
      )
      successResponse(res, StatusCodes.OK, result)
    } catch (error) {
      next(error)
    }
  }

/** logged-in employee (every requisition action is taken by an employee) */
const actorOf = (req: TAnyReq): number => {
  const id = Number(req?.user?.employee_id)
  if (!id)
    throw new HttpError({
      statusCode: StatusCodes.UNAUTHORIZED,
      message: { tag: 'Login required' },
      description: 'No employee on the session',
    })
  return id
}

const idOf = (req: TAnyReq) => Number(req.params.id)
const text = (value: unknown) =>
  value === undefined || value === null || value === ''
    ? undefined
    : String(value)
const num = (value: unknown) =>
  value === undefined || value === null || value === ''
    ? undefined
    : Number(value)
const paging = (req: TAnyReq) => ({
  page: Math.max(1, num(req.query.page) ?? 1),
  pageSize: Math.min(5000, Math.max(1, num(req.query.pageSize) ?? 10)),
  search: text(req.query.search),
})

/** requisition documents are stored with the employee files: uploads/requisition/{employee code}/ */
const s3Uploader: TRequisitionUploader = async (file, folder) => {
  const [key] = await uploadFilesToS3([file], 'requisition', folder)
  if (!key) throw new Error('Document upload to storage failed')
  return key
}

/* --------------------------------- policies -------------------------------- */

export const requisitionLookupsController = handle((_req, transaction) =>
  requisitionLookupsUseCase(policyRepo, transaction),
)

export const requisitionPolicyListController = handle<unknown, Partial<GetApiV1HrmsRequisitionPoliciesParams>>((req, transaction) =>
  requisitionPolicyListUseCase(
    {
      policy_type: req.query.policy_type as TRequisitionPolicyType,
      is_active: num(req.query.is_active),
      ...paging(req),
    },
    policyRepo,
    transaction,
  ),
)

export const getRequisitionPolicyController = handle((req, transaction) =>
  getRequisitionPolicyUseCase(idOf(req), policyRepo, transaction),
)

export const requisitionPolicyCreateController = handle<PostApiV1HrmsRequisitionPoliciesBody, ParsedQs>((req, transaction) =>
  requisitionPolicyCreateUseCase(
    req.body as TRequisitionPolicyBody,
    req?.user?.employee_id,
    policyRepo,
    transaction,
  ),
)

export const requisitionPolicyEditController = handle<PutApiV1HrmsRequisitionPoliciesIdBody, ParsedQs>((req, transaction) =>
  requisitionPolicyEditUseCase(
    idOf(req),
    req.body as TRequisitionPolicyBody,
    req?.user?.employee_id,
    policyRepo,
    transaction,
  ),
)

export const requisitionPolicyDeleteController = handle((req, transaction) =>
  requisitionPolicyDeleteUseCase(
    idOf(req),
    req?.user?.employee_id,
    policyRepo,
    transaction,
  ),
)

/* ----------------------------- requests (admin) ----------------------------- */

const listFilters = (req: TAnyReq): TRequisitionListFilters => ({
  request_type: text(
    req.query.request_type,
  ) as TRequisitionListFilters['request_type'],
  status: text(req.query.status) as TRequisitionListFilters['status'],
  recall_status: text(
    req.query.recall_status,
  ) as TRequisitionListFilters['recall_status'],
  policy_id: num(req.query.policy_id),
  from: text(req.query.from),
  to: text(req.query.to),
  ...paging(req),
})

export const requisitionDashboardController = handle<unknown, GetApiV1HrmsRequisitionDashboardParams>((req, transaction) =>
  requisitionDashboardUseCase(
    { from: text(req.query.from), to: text(req.query.to) },
    requestRepo,
    transaction,
  ),
)

export const requisitionRequestListController = handle<unknown, GetApiV1HrmsRequisitionRequestsParams>((req, transaction) =>
  requisitionRequestListUseCase(listFilters(req), requestRepo, transaction),
)

export const getRequisitionRequestController = handle((req, transaction) =>
  getRequisitionRequestUseCase(
    idOf(req),
    actorOf(req),
    requestRepo,
    transaction,
  ),
)

export const requisitionDecisionController = handle<PostApiV1HrmsRequisitionRequestsIdDecisionBody, ParsedQs>((req, transaction) =>
  requisitionDecisionUseCase(
    idOf(req),
    { decision: req.body.decision, comment: req.body.comment },
    actorOf(req),
    requestRepo,
    transaction,
  ),
)

export const requisitionRecallDecisionController = handle<PostApiV1HrmsRequisitionRequestsIdRecallDecisionBody, ParsedQs>((req, transaction) =>
  requisitionRecallDecisionUseCase(
    idOf(req),
    { decision: req.body.decision, comment: req.body.comment },
    actorOf(req),
    requestRepo,
    transaction,
  ),
)

export const requisitionCommentListController = handle((req, transaction) =>
  requisitionCommentListUseCase(
    idOf(req),
    actorOf(req),
    requestRepo,
    transaction,
  ),
)

export const requisitionCommentAddController = handle<PostApiV1HrmsRequisitionRequestsIdCommentsBody, ParsedQs>((req, transaction) =>
  requisitionCommentAddUseCase(
    idOf(req),
    String(req.body.comment),
    actorOf(req),
    requestRepo,
    transaction,
  ),
)

export const requisitionPaymentController = handle<PostApiV1HrmsRequisitionRequestsIdPaymentBody, ParsedQs>((req, transaction) =>
  requisitionPaymentUseCase(
    idOf(req),
    req.body as PostApiV1HrmsRequisitionRequestsIdPaymentBody,
    actorOf(req),
    requestRepo,
    transaction,
  ),
)

export const requisitionTransactionListController = handle<unknown, GetApiV1HrmsRequisitionTransactionsParams>((req, transaction) =>
  requisitionTransactionListUseCase(
    {
      ...paging(req),
      payment_method: text(req.query.payment_method),
      from: text(req.query.from),
      to: text(req.query.to),
    },
    requestRepo,
    transaction,
  ),
)

/* ------------------------------- employee side ------------------------------ */

export const myRequisitionPoliciesController = handle<unknown, GetApiV1HrmsRequisitionMyPoliciesParams>((req, transaction) =>
  myRequisitionPoliciesUseCase(
    req.query.policy_type as TRequisitionPolicyType,
    actorOf(req),
    policyRepo,
    requestRepo,
    transaction,
  ),
)

export const myRequisitionListController = handle<unknown, GetApiV1HrmsRequisitionMyRequestsParams>((req, transaction) => {
  const { request_type, status, page, pageSize, search } = listFilters(req)
  return myRequisitionListUseCase(
    { request_type, status, page, pageSize, search },
    actorOf(req),
    requestRepo,
    transaction,
  )
})

export const myRequisitionCreateController = handle<PostApiV1HrmsRequisitionMyRequestsBody, ParsedQs>((req, transaction) =>
  myRequisitionCreateUseCase(
    req.body as PostApiV1HrmsRequisitionMyRequestsBody,
    (req.files as Express.Multer.File[] | undefined) ?? [],
    actorOf(req),
    s3Uploader,
    policyRepo,
    requestRepo,
    transaction,
  ),
)

export const myRequisitionRecallController = handle<PutApiV1HrmsRequisitionMyRequestsIdRecallBody, ParsedQs>((req, transaction) =>
  myRequisitionRecallUseCase(
    idOf(req),
    String(req.body.reason),
    actorOf(req),
    requestRepo,
    transaction,
  ),
)

export const myRequisitionCancelController = handle((req, transaction) =>
  myRequisitionCancelUseCase(idOf(req), actorOf(req), requestRepo, transaction),
)

export const myRequisitionConfirmReceiptController = handle(
  (req, transaction) =>
    myRequisitionConfirmReceiptUseCase(
      idOf(req),
      actorOf(req),
      requestRepo,
      transaction,
    ),
)
