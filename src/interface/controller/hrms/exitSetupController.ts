import { NextFunction, Request, Response } from 'express'
import { Transaction } from 'sequelize'
import * as setup from '@/application/useCase/hrms/exitSetupUseCase'
import * as policy from '@/application/useCase/hrms/exitPolicyUseCase'
import * as record from '@/application/useCase/hrms/exitRecordUseCase'
import { exitActivityRemindersUseCase } from '@/application/useCase/hrms/exitReminderUseCase'
import { uploadFilesToS3 } from '@/application/utils/common/uploadsFiles'
import { badRequestError } from '@/application/useCase/hrms/employeeCommon'
import { queryNumber, runLeaveUseCase } from './leaveDeps'

const actorOf = (req: Request) => Number(req.user?.employee_id)
const idOf = (req: Request) => (req.params.id ? Number(req.params.id) : null)
const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : undefined)
const paging = (req: Request) => ({ page: queryNumber(req.query.page) ?? 1, pageSize: queryNumber(req.query.pageSize) ?? 10, search: text(req.query.search) })

/** One handler per use case, each inside a unit of work */
const handle =
  (work: (req: Request, transaction: Transaction) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) =>
    runLeaveUseCase(res, next, (t) => work(req, t))

/** HR sends the due clearance task reminders / escalations now (the daily job does the same) */
export const exitRemindersRun = handle((req, t) => exitActivityRemindersUseCase(t, undefined, actorOf(req)))

export const exitSetupOptions = handle((_req, t) => setup.exitSetupOptionsUseCase(t))

export const exitModeList = handle((_req, t) => setup.exitModeListUseCase(t))
export const exitModeSave = handle((req, t) => setup.exitModeSaveUseCase(idOf(req), req.body, t))
export const exitModeSelection = handle((req, t) => setup.exitModeSelectionUseCase(req.body, t))

export const exitReasonList = handle((req, t) => setup.exitReasonListUseCase(paging(req), t))
export const exitReasonSave = handle((req, t) => setup.exitReasonSaveUseCase(idOf(req), req.body, actorOf(req), t))
export const exitReasonDelete = handle((req, t) => setup.exitReasonDeleteUseCase(req.body.ids, actorOf(req), t))
export const exitReasonBulk = handle((req, t) => setup.exitReasonBulkUseCase(req.body, actorOf(req), t))

export const exitBenefitList = handle((req, t) =>
  setup.exitBenefitListUseCase({ ...paging(req), category: text(req.query.category) ?? 'general' }, t),
)
export const exitBenefitSave = handle((req, t) => setup.exitBenefitSaveUseCase(idOf(req), req.body, actorOf(req), t))
export const exitBenefitDelete = handle((req, t) => setup.exitBenefitDeleteUseCase(Number(req.params.id), actorOf(req), t))

export const exitActivityList = handle((req, t) =>
  setup.exitActivityListUseCase(
    { ...paging(req), exit_mode_id: queryNumber(req.query.exit_mode_id), activity_type: text(req.query.activity_type) },
    t,
  ),
)
export const exitActivityGet = handle((req, t) => setup.exitActivityGetUseCase(Number(req.params.id), t))
export const exitActivitySave = handle((req, t) => setup.exitActivitySaveUseCase(idOf(req), req.body, actorOf(req), t))
export const exitActivityDuplicate = handle((req, t) => setup.exitActivityDuplicateUseCase(Number(req.params.id), actorOf(req), t))
export const exitActivityDelete = handle((req, t) => setup.exitActivityDeleteUseCase(Number(req.params.id), actorOf(req), t))

export const exitSettingsGet = handle((_req, t) => setup.exitSettingsGetUseCase(t))
export const exitSettingsSave = handle((req, t) => setup.exitSettingsSaveUseCase(req.body, actorOf(req), t))
export const exitNotificationGet = handle((_req, t) => setup.exitNotificationGetUseCase(t))
export const exitNotificationSave = handle((req, t) => setup.exitNotificationSaveUseCase(req.body, actorOf(req), t))

export const exitPolicyList = handle((req, t) =>
  policy.exitPolicyListUseCase({ ...paging(req), exit_mode_id: queryNumber(req.query.exit_mode_id) }, t),
)
export const exitPolicyGet = handle((req, t) => policy.exitPolicyGetUseCase(Number(req.params.id), t))
export const exitPolicySave = handle((req, t) => policy.exitPolicySaveUseCase(idOf(req), req.body, actorOf(req), t))
export const exitPolicyDelete = handle((req, t) => policy.exitPolicyDeleteUseCase(Number(req.params.id), actorOf(req), t))

export const certificateTemplateList = handle((req, t) => record.certificateTemplateListUseCase(paging(req), t))
export const certificateTemplateGet = handle((req, t) => record.certificateTemplateGetUseCase(Number(req.params.id), t))
export const certificateTemplateSave = handle((req, t) => record.certificateTemplateSaveUseCase(idOf(req), req.body, actorOf(req), t))
export const certificateTemplateDelete = handle((req, t) => record.certificateTemplateDeleteUseCase(Number(req.params.id), actorOf(req), t))
export const certificateList = handle((req, t) => record.certificateListUseCase({ ...paging(req), status: text(req.query.status) }, t))
export const certificateCreate = handle((req, t) => record.certificateCreateUseCase(req.body, actorOf(req), t))
export const certificateAction = handle((req, t) => record.certificateActionUseCase(Number(req.params.id), req.body.action, actorOf(req), t))

export const exitChangeMode = handle((req, t) => record.exitChangeModeUseCase(Number(req.params.id), req.body, actorOf(req), t))
export const exitReinstate = handle((req, t) => record.exitReinstateUseCase(Number(req.params.id), req.body, actorOf(req), t))
export const exitReinstatedList = handle((req, t) => record.exitReinstatedListUseCase(paging(req), t))
export const exitUpload = handle((req, t) => record.exitUploadUseCase(req.body, actorOf(req), t))

const IMAGE_TYPES = ['image/png', 'image/jpeg']

/** Letterhead / watermark / signature image of a certificate template */
export const certificateImageUpload = async (req: Request, res: Response, next: NextFunction) => {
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
