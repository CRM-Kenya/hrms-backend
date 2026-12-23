import { NextFunction, Request, Response } from 'express'
import { ParamsDictionary } from 'express-serve-static-core'
import { ParsedQs } from 'qs'
import { Transaction } from 'sequelize'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import {
  GetApiV1HrmsMyTrainingCpdParams,
  GetApiV1HrmsMyTrainingNeedsParams,
  GetApiV1HrmsMyTrainingRequestsParams,
  GetApiV1HrmsTrainingCpdParams,
  GetApiV1HrmsTrainingNeedsParams,
  PostApiV1HrmsMyTrainingNeedsBody,
  PostApiV1HrmsTrainingCpdBody,
  PostApiV1HrmsTrainingNeedsBody,
  PutApiV1HrmsTrainingCpdIdBody,
  PutApiV1HrmsTrainingNeedsIdBody,
  GetApiV1HrmsTrainingProgramsParams,
  GetApiV1HrmsTrainingRequestsParams,
  PostApiV1HrmsMyTrainingRequestsBody,
  PostApiV1HrmsTrainingRequestsIdDecisionBody,
  PutApiV1HrmsTrainingSettingsBody,
  PostApiV1HrmsTrainingProgramsBody,
  PostApiV1HrmsTrainingProgramsIdCertificatesBody,
  PostApiV1HrmsTrainingProgramsIdFeedbackBody,
  PostApiV1HrmsTrainingProgramsIdMaterialsBody,
  PostApiV1HrmsTrainingProgramsIdParticipantsBody,
  PostApiV1HrmsTrainingProgramsIdStatusBody,
  PutApiV1HrmsTrainingParticipantsIdBody,
  PutApiV1HrmsTrainingProgramsIdBody,
} from '@/domain/types/models/api.schemas'
import * as training from '@/application/useCase/hrms/trainingUseCase'
import * as requests from '@/application/useCase/hrms/trainingRequestUseCase'
import * as cpd from '@/application/useCase/hrms/trainingCpdUseCase'
import * as certificates from '@/application/useCase/hrms/trainingCertificateUseCase'
import * as feedback from '@/application/useCase/hrms/trainingFeedbackUseCase'
import * as materials from '@/application/useCase/hrms/trainingMaterialUseCase'
import { badRequestError } from '@/application/useCase/hrms/employeeCommon'
import { uploadFilesToS3 } from '@/application/utils/common/uploadsFiles'
import { MySqlSurveyRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlSurveyRepository'
import { MySqlSurveyAdministrationRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlSurveyAdministrationRepository'
import { MySqlSurveyParticipantRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlSurveyParticipantRepository'
import { MySqlSurveyResponseRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlSurveyResponseRepository'
import { MySqlApprovalRequestRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlApprovalRequestRepository'
import { MySqlHrNotificationRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlHrNotificationRepository'
import { MySqlRedeploymentRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlRedeploymentRepository'
import { MySqlTrainingRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlTrainingRepository'
import { queryNumber, runLeaveUseCase } from './leaveDeps'

// B301 Training Management (HR side), mounted at /hrms/training

const deps = { trainingRepo: MySqlTrainingRepository }
const requestDeps = { trainingRepo: MySqlTrainingRepository, approvalRepo: MySqlApprovalRequestRepository, notificationRepo: MySqlHrNotificationRepository, settingsRepo: MySqlRedeploymentRepository }
const feedbackDeps = {
  trainingRepo: MySqlTrainingRepository,
  surveyRepo: MySqlSurveyRepository,
  administrationRepo: MySqlSurveyAdministrationRepository,
  participantRepo: MySqlSurveyParticipantRepository,
  responseRepo: MySqlSurveyResponseRepository,
  notificationRepo: MySqlHrNotificationRepository,
}
const actorOf = (req: Pick<Request, 'user'>) => Number(req.user?.employee_id)
const idOf = (req: Pick<Request, 'params'>) => Number(req.params.id)
const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : undefined)

type TReq<B = unknown, Q = ParsedQs> = Request<ParamsDictionary, unknown, B, Q>
const run =
  <B = unknown, Q = ParsedQs>(work: (req: TReq<B, Q>, t: Parameters<Parameters<typeof runLeaveUseCase>[2]>[0]) => Promise<unknown>) =>
  (req: TReq<B, Q>, res: Response, next: NextFunction) =>
    runLeaveUseCase(res, next, (t) => work(req, t))

export const trainingSummary = run((_req, t) => training.trainingSummaryUseCase(deps, t))
export const trainingProgramList = run<unknown, Partial<GetApiV1HrmsTrainingProgramsParams>>((req, t) =>
  training.trainingProgramListUseCase(
    deps,
    {
      page: queryNumber(req.query.page) ?? 1,
      pageSize: queryNumber(req.query.pageSize) ?? 10,
      search: text(req.query.search),
      status: text(req.query.status),
      calendar_year: queryNumber(req.query.calendar_year),
      category: text(req.query.category),
      from: text(req.query.from),
      to: text(req.query.to),
    },
    t,
  ),
)
export const trainingProgramGet = run((req, t) => training.trainingProgramGetUseCase(deps, idOf(req), t))
export const trainingProgramCreate = run<PostApiV1HrmsTrainingProgramsBody>((req, t) => training.trainingProgramCreateUseCase(deps, req.body, actorOf(req), t))
export const trainingProgramUpdate = run<PutApiV1HrmsTrainingProgramsIdBody>((req, t) => training.trainingProgramUpdateUseCase(deps, idOf(req), req.body, actorOf(req), t))
export const trainingProgramStatus = run<PostApiV1HrmsTrainingProgramsIdStatusBody>((req, t) => training.trainingProgramStatusUseCase(deps, idOf(req), req.body, actorOf(req), t))
export const trainingProgramDelete = run((req, t) => training.trainingProgramDeleteUseCase(deps, idOf(req), actorOf(req), t))
export const trainingCertificatesIssue = run<PostApiV1HrmsTrainingProgramsIdCertificatesBody>((req, t) =>
  certificates.trainingCertificatesIssueUseCase(deps, idOf(req), req.body ?? {}, actorOf(req), t),
)
export const trainingFeedbackGet = run((req, t) => feedback.trainingFeedbackGetUseCase(feedbackDeps, idOf(req), t))
export const trainingFeedbackSend = run<PostApiV1HrmsTrainingProgramsIdFeedbackBody>((req, t) => feedback.trainingFeedbackSendUseCase(feedbackDeps, idOf(req), req.body, actorOf(req), t))
export const trainingMaterialList = run((req, t) => materials.trainingMaterialListUseCase(deps, idOf(req), t))
export const trainingMaterialDelete = run((req, t) => materials.trainingMaterialDeleteUseCase(deps, idOf(req), actorOf(req), t))
export const myTrainingMaterials = run((req, t) => materials.myMaterialsUseCase(deps, actorOf(req), t))

const MATERIAL_MAX_MB = 100
const MATERIAL_FILE_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'image/png',
  'image/jpeg',
  'video/mp4',
  'video/quicktime',
  'video/webm',
  'audio/mpeg',
  'audio/mp4',
  'audio/x-m4a',
]

/** Stores the file in S3 first (when there is one), then records the material of the programme */
export const trainingMaterialUpload = async (req: Request<ParamsDictionary, unknown, PostApiV1HrmsTrainingProgramsIdMaterialsBody, ParsedQs>, res: Response, next: NextFunction) => {
  const file = req.file
  const programId = idOf(req)
  if (file && (!MATERIAL_FILE_TYPES.includes(file.mimetype) || file.size > MATERIAL_MAX_MB * 1024 * 1024)) {
    return next(badRequestError(`Upload a PDF, Word, Excel, PowerPoint, image, video or audio file of at most ${MATERIAL_MAX_MB} MB`))
  }
  try {
    const [path] = file ? await uploadFilesToS3([file], materials.TRAINING_MATERIAL_FOLDER, String(programId)) : []
    if (file && !path) return next(badRequestError('The file could not be stored'))
    await runLeaveUseCase(res, next, (t) =>
      materials.trainingMaterialCreateUseCase(
        deps,
        programId,
        { title: String(req.body?.title ?? ''), material_type: req.body?.material_type, link_url: req.body?.link_url, path: path ?? null, file_name: file?.originalname ?? null, file_size: file?.size ?? null },
        actorOf(req),
        t,
      ),
    )
  } catch (error) {
    next(error)
  }
}
export const myTrainingFeedback = run((req, t) => feedback.myFeedbackUseCase(feedbackDeps, actorOf(req), t))
export const myTrainingCertificates = run((req, t) => certificates.myCertificatesUseCase(deps, actorOf(req), t))
/** the employee's own certificate as an HTML page */
export const myTrainingCertificatePreview = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const html = await MySQLCommonRepository.wrapInWorkUnitCtx((t: Transaction) => certificates.myCertificatePreviewUseCase(deps, actorOf(req), idOf(req), t))
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    res.status(200).send(html)
  } catch (error) {
    next(error)
  }
}
export const trainingParticipantsAdd = run<PostApiV1HrmsTrainingProgramsIdParticipantsBody>((req, t) => training.trainingParticipantsAddUseCase(deps, idOf(req), req.body, actorOf(req), t))
export const trainingParticipantUpdate = run<PutApiV1HrmsTrainingParticipantsIdBody>((req, t) => training.trainingParticipantUpdateUseCase(deps, idOf(req), req.body, actorOf(req), t))
export const trainingParticipantRemove = run((req, t) => training.trainingParticipantRemoveUseCase(deps, idOf(req), actorOf(req), t))
export const trainingEmployees = run<unknown, { search?: string }>((req, t) => training.trainingEmployeesUseCase(deps, text(req.query.search) ?? '', t))

// training requests and their approval workflow
const paging = (query: { page?: unknown; pageSize?: unknown; search?: unknown; status?: unknown }) => ({
  page: queryNumber(query.page) ?? 1,
  pageSize: queryNumber(query.pageSize) ?? 10,
  search: text(query.search),
  status: text(query.status),
})
export const trainingSettingsGet = run((_req, t) => requests.trainingSettingsGetUseCase(requestDeps, t))
export const trainingSettingsSave = run<PutApiV1HrmsTrainingSettingsBody>((req, t) => requests.trainingSettingsSaveUseCase(requestDeps, req.body, req.user?.employee_id, t))
export const trainingRequestList = run<unknown, Partial<GetApiV1HrmsTrainingRequestsParams>>((req, t) => requests.trainingRequestListUseCase(requestDeps, paging(req.query), t))
export const trainingRequestGet = run((req, t) => requests.trainingRequestGetUseCase(requestDeps, idOf(req), t))
export const trainingRequestDecision = run<PostApiV1HrmsTrainingRequestsIdDecisionBody>((req, t) => requests.trainingRequestDecisionUseCase(requestDeps, idOf(req), req.body, actorOf(req), t))

// the employee's own side (Self Service): every call is limited to the signed-in employee
export const myTrainingPrograms = run((req, t) => requests.myTrainingProgramsUseCase(requestDeps, actorOf(req), t))
export const myTrainingList = run<unknown, Partial<GetApiV1HrmsMyTrainingRequestsParams>>((req, t) => requests.myTrainingListUseCase(requestDeps, actorOf(req), paging(req.query), t))
export const myTrainingApply = run<PostApiV1HrmsMyTrainingRequestsBody>((req, t) => requests.myTrainingApplyUseCase(requestDeps, actorOf(req), req.body, t))
export const myTrainingCancel = run((req, t) => requests.myTrainingCancelUseCase(requestDeps, idOf(req), actorOf(req), t))

// CPD hours and training needs
export const trainingCpdList = run<unknown, Partial<GetApiV1HrmsTrainingCpdParams>>((req, t) =>
  cpd.cpdListUseCase(deps, { page: queryNumber(req.query.page) ?? 1, pageSize: queryNumber(req.query.pageSize) ?? 10, search: text(req.query.search), year: queryNumber(req.query.year) }, t),
)
export const trainingCpdAllocate = run<PostApiV1HrmsTrainingCpdBody>((req, t) => cpd.cpdAllocateUseCase(deps, req.body, actorOf(req), t))
export const trainingCpdUpdate = run<PutApiV1HrmsTrainingCpdIdBody>((req, t) => cpd.cpdUpdateUseCase(deps, idOf(req), req.body, actorOf(req), t))
export const trainingNeedList = run<unknown, Partial<GetApiV1HrmsTrainingNeedsParams>>((req, t) =>
  cpd.needListUseCase(deps, { ...paging(req.query), priority: text(req.query.priority) }, t),
)
export const trainingNeedCreate = run<PostApiV1HrmsTrainingNeedsBody>((req, t) => cpd.needCreateUseCase(deps, req.body, actorOf(req), t))
export const trainingNeedUpdate = run<PutApiV1HrmsTrainingNeedsIdBody>((req, t) => cpd.needUpdateUseCase(deps, idOf(req), req.body, actorOf(req), t))
export const trainingNeedDelete = run((req, t) => cpd.needDeleteUseCase(deps, idOf(req), actorOf(req), t))
export const myTrainingCpd = run<unknown, Partial<GetApiV1HrmsMyTrainingCpdParams>>((req, t) => cpd.myCpdUseCase(deps, actorOf(req), queryNumber(req.query.year), t))
export const myTrainingNeedList = run<unknown, Partial<GetApiV1HrmsMyTrainingNeedsParams>>((req, t) => cpd.myNeedListUseCase(deps, actorOf(req), paging(req.query), t))
export const myTrainingNeedCreate = run<PostApiV1HrmsMyTrainingNeedsBody>((req, t) => cpd.myNeedCreateUseCase(deps, actorOf(req), req.body, t))
