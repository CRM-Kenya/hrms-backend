import { ParamsDictionary } from 'express-serve-static-core'
import { ParsedQs } from 'qs'
import {
  GetApiV1HrmsExitActivitiesParams,
  GetApiV1HrmsExitBenefitsParams,
  GetApiV1HrmsExitCertificateTemplatesParams,
  GetApiV1HrmsExitCertificatesParams,
  GetApiV1HrmsExitPoliciesParams,
  GetApiV1HrmsExitReasonsParams,
  GetApiV1HrmsExitReinstatedParams,
  PostApiV1HrmsExitActivitiesBody,
  PostApiV1HrmsExitBenefitsBody,
  PostApiV1HrmsExitCertificateImagesBody,
  PostApiV1HrmsExitCertificateTemplatesBody,
  PostApiV1HrmsExitCertificatesBody,
  PostApiV1HrmsExitHistoryIdReinstateBody,
  PostApiV1HrmsExitHistoryUploadBody,
  PostApiV1HrmsExitModesBody,
  PostApiV1HrmsExitPoliciesBody,
  PostApiV1HrmsExitReasonsBody,
  PostApiV1HrmsExitReasonsBulkBody,
  PostApiV1HrmsExitReasonsDeleteBody,
  PutApiV1HrmsExitCertificatesIdBody,
  PutApiV1HrmsExitHistoryIdExitModeBody,
  PutApiV1HrmsExitModesSelectionBody,
  PutApiV1HrmsExitNotificationSettingsBody,
  PutApiV1HrmsExitSettingsBody,
} from '@/domain/types/models/api.schemas'
import { NextFunction, Request, Response } from 'express'
import { Transaction } from 'sequelize'
import * as setup from '@/application/useCase/hrms/exitSetupUseCase'
import * as policy from '@/application/useCase/hrms/exitPolicyUseCase'
import * as record from '@/application/useCase/hrms/exitRecordUseCase'
import { exitActivityRemindersUseCase } from '@/application/useCase/hrms/exitReminderUseCase'
import { uploadFilesToS3 } from '@/application/utils/common/uploadsFiles'
import { badRequestError } from '@/application/useCase/hrms/employeeCommon'
import { queryNumber, runLeaveUseCase } from './leaveDeps'

// a request whose body and query are typed by the handler (helpers read any of them)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type TAnyReq = Request<ParamsDictionary, any, any, any>

const actorOf = (req: TAnyReq) => Number(req.user?.employee_id)
const idOf = (req: TAnyReq) => (req.params.id ? Number(req.params.id) : null)
const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : undefined)
const paging = (req: TAnyReq) => ({ page: queryNumber(req.query.page) ?? 1, pageSize: queryNumber(req.query.pageSize) ?? 10, search: text(req.query.search) })

/** One handler per use case, each inside a unit of work */
const handle =
  <B = unknown, Q = ParsedQs>(work: (req: Request<ParamsDictionary, unknown, B, Q>, transaction: Transaction) => Promise<unknown>) => (req: Request<ParamsDictionary, unknown, B, Q>, res: Response, next: NextFunction) =>
    runLeaveUseCase(res, next, (t) => work(req, t))

/** HR sends the due clearance task reminders / escalations now (the daily job does the same) */
export const exitRemindersRun = handle((req, t) => exitActivityRemindersUseCase(t, undefined, actorOf(req)))

export const exitSetupOptions = handle((_req, t) => setup.exitSetupOptionsUseCase(t))

export const exitModeList = handle((_req, t) => setup.exitModeListUseCase(t))
export const exitModeSave = handle<PostApiV1HrmsExitModesBody, ParsedQs>((req, t) => setup.exitModeSaveUseCase(idOf(req), req.body, t))
export const exitModeSelection = handle<PutApiV1HrmsExitModesSelectionBody, ParsedQs>((req, t) => setup.exitModeSelectionUseCase(req.body, t))

export const exitReasonList = handle<unknown, GetApiV1HrmsExitReasonsParams>((req, t) => setup.exitReasonListUseCase(paging(req), t))
export const exitReasonSave = handle<PostApiV1HrmsExitReasonsBody, ParsedQs>((req, t) => setup.exitReasonSaveUseCase(idOf(req), req.body, actorOf(req), t))
export const exitReasonDelete = handle<PostApiV1HrmsExitReasonsDeleteBody, ParsedQs>((req, t) => setup.exitReasonDeleteUseCase(req.body.ids, actorOf(req), t))
export const exitReasonBulk = handle<PostApiV1HrmsExitReasonsBulkBody, ParsedQs>((req, t) => setup.exitReasonBulkUseCase(req.body, actorOf(req), t))

export const exitBenefitList = handle<unknown, GetApiV1HrmsExitBenefitsParams>((req, t) =>
  setup.exitBenefitListUseCase({ ...paging(req), category: text(req.query.category) ?? 'general' }, t),
)
export const exitBenefitSave = handle<PostApiV1HrmsExitBenefitsBody, ParsedQs>((req, t) => setup.exitBenefitSaveUseCase(idOf(req), req.body, actorOf(req), t))
export const exitBenefitDelete = handle((req, t) => setup.exitBenefitDeleteUseCase(Number(req.params.id), actorOf(req), t))

export const exitActivityList = handle<unknown, GetApiV1HrmsExitActivitiesParams>((req, t) =>
  setup.exitActivityListUseCase(
    { ...paging(req), exit_mode_id: queryNumber(req.query.exit_mode_id), activity_type: text(req.query.activity_type) },
    t,
  ),
)
export const exitActivityGet = handle((req, t) => setup.exitActivityGetUseCase(Number(req.params.id), t))
export const exitActivitySave = handle<PostApiV1HrmsExitActivitiesBody, ParsedQs>((req, t) => setup.exitActivitySaveUseCase(idOf(req), req.body, actorOf(req), t))
export const exitActivityDuplicate = handle((req, t) => setup.exitActivityDuplicateUseCase(Number(req.params.id), actorOf(req), t))
export const exitActivityDelete = handle((req, t) => setup.exitActivityDeleteUseCase(Number(req.params.id), actorOf(req), t))

export const exitSettingsGet = handle((_req, t) => setup.exitSettingsGetUseCase(t))
export const exitSettingsSave = handle<PutApiV1HrmsExitSettingsBody, ParsedQs>((req, t) => setup.exitSettingsSaveUseCase(req.body, actorOf(req), t))
export const exitNotificationGet = handle((_req, t) => setup.exitNotificationGetUseCase(t))
export const exitNotificationSave = handle<PutApiV1HrmsExitNotificationSettingsBody, ParsedQs>((req, t) => setup.exitNotificationSaveUseCase(req.body, actorOf(req), t))

export const exitPolicyList = handle<unknown, GetApiV1HrmsExitPoliciesParams>((req, t) =>
  policy.exitPolicyListUseCase({ ...paging(req), exit_mode_id: queryNumber(req.query.exit_mode_id) }, t),
)
export const exitPolicyGet = handle((req, t) => policy.exitPolicyGetUseCase(Number(req.params.id), t))
export const exitPolicySave = handle<PostApiV1HrmsExitPoliciesBody, ParsedQs>((req, t) => policy.exitPolicySaveUseCase(idOf(req), req.body, actorOf(req), t))
export const exitPolicyDelete = handle((req, t) => policy.exitPolicyDeleteUseCase(Number(req.params.id), actorOf(req), t))

export const certificateTemplateList = handle<unknown, GetApiV1HrmsExitCertificateTemplatesParams>((req, t) => record.certificateTemplateListUseCase(paging(req), t))
export const certificateTemplateGet = handle((req, t) => record.certificateTemplateGetUseCase(Number(req.params.id), t))
export const certificateTemplateSave = handle<PostApiV1HrmsExitCertificateTemplatesBody, ParsedQs>((req, t) => record.certificateTemplateSaveUseCase(idOf(req), req.body, actorOf(req), t))
export const certificateTemplateDelete = handle((req, t) => record.certificateTemplateDeleteUseCase(Number(req.params.id), actorOf(req), t))
export const certificateList = handle<unknown, GetApiV1HrmsExitCertificatesParams>((req, t) => record.certificateListUseCase({ ...paging(req), status: text(req.query.status) }, t))
export const certificateCreate = handle<PostApiV1HrmsExitCertificatesBody, ParsedQs>((req, t) => record.certificateCreateUseCase(req.body, actorOf(req), t))
export const certificateAction = handle<PutApiV1HrmsExitCertificatesIdBody, ParsedQs>((req, t) => record.certificateActionUseCase(Number(req.params.id), req.body.action, actorOf(req), t))

export const exitChangeMode = handle<PutApiV1HrmsExitHistoryIdExitModeBody, ParsedQs>((req, t) => record.exitChangeModeUseCase(Number(req.params.id), req.body, actorOf(req), t))
export const exitReinstate = handle<PostApiV1HrmsExitHistoryIdReinstateBody, ParsedQs>((req, t) => record.exitReinstateUseCase(Number(req.params.id), req.body, actorOf(req), t))
export const exitReinstatedList = handle<unknown, GetApiV1HrmsExitReinstatedParams>((req, t) => record.exitReinstatedListUseCase(paging(req), t))
export const exitUpload = handle<PostApiV1HrmsExitHistoryUploadBody, ParsedQs>((req, t) => record.exitUploadUseCase(req.body, actorOf(req), t))

const IMAGE_TYPES = ['image/png', 'image/jpeg']

/** Letterhead / watermark / signature image of a certificate template */
export const certificateImageUpload = async (req: Request<ParamsDictionary, unknown, PostApiV1HrmsExitCertificateImagesBody, ParsedQs>, res: Response, next: NextFunction) => {
  const file = req.file
  if (!file || !IMAGE_TYPES.includes(file.mimetype) || file.size > 10 * 1024 * 1024) {
    return next(badRequestError('Upload a JPG or PNG image of at most 10 MB'))
  }
  try {
    const [path] = await uploadFilesToS3([file], 'exit-certificate', 'templates')
    res.status(200).json({ path })
  } catch (error) {
    next(error)
  }
}
