import { NextFunction, Request, Response } from 'express'
import { ParamsDictionary } from 'express-serve-static-core'
import { ParsedQs } from 'qs'
import { Transaction } from 'sequelize'
import {
  PostApiV1HrmsConfirmationLettersBulkSendBody,
  PostApiV1HrmsConfirmationPoliciesBody,
  PostApiV1HrmsConfirmationRequestsBody,
  PostApiV1HrmsConfirmationRequestsIdDecisionBody,
  PostApiV1HrmsLetterRequestsIdDecisionBody,
  PostApiV1HrmsLetterTemplatesBody,
  PostApiV1HrmsLetterRequestsIdSendBody,
  PostApiV1HrmsOnboardingApplicantsBody,
  PostApiV1HrmsOnboardingApplicantsIdConvertBody,
  PostApiV1HrmsOnboardingApplicantsIdOfferLetterBody,
  PostApiV1HrmsOnboardingBatchesBody,
  PostApiV1HrmsOnboardingTemplatesBody,
  PutApiV1HrmsOnboardingApplicantsIdBody,
  PutApiV1HrmsOnboardingApplicantsIdBuddyBody,
  PutApiV1HrmsOnboardingApplicantsIdOfferStatusBody,
  PutApiV1HrmsOnboardingBatchesIdApplicantsBody,
} from '@/domain/types/models/api.schemas'
import * as onboarding from '@/application/useCase/hrms/onboarding/onboardingUseCase'
import * as letters from '@/application/useCase/hrms/onboarding/letterUseCase'
import * as confirmation from '@/application/useCase/hrms/onboarding/confirmationUseCase'
import { uploadFilesToS3 } from '@/application/utils/common/uploadsFiles'
import { badRequestError } from '@/application/useCase/hrms/employeeCommon'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import { queryNumber, runLeaveUseCase } from './leaveDeps'

/** B205 Onboarding and Confirmation (HR side), mounted at /hrms */

const actorOf = (req: Request) => Number(req.user?.employee_id)
const idOf = (req: Request) => (req.params.id ? Number(req.params.id) : null)
const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : undefined)
const paging = (req: Request) => ({ page: queryNumber(req.query.page) ?? 1, pageSize: queryNumber(req.query.pageSize) ?? 10, search: text(req.query.search) })
const truthy = (value: unknown) => ['1', 'true'].includes(String(value ?? '').toLowerCase())

// the body type comes from the YAML (api-docs) of the route; handlers that do not name one read it untyped
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const handle =
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  <B = any, Q = ParsedQs>(work: (req: Request<ParamsDictionary, unknown, B, Q>, transaction: Transaction) => Promise<unknown>) =>
  (req: Request<ParamsDictionary, unknown, B, Q>, res: Response, next: NextFunction) =>
    runLeaveUseCase(res, next, (t) => work(req, t))

/** a CSV template is plain text (the screens read it with response.text()) */
const csv = (build: () => { fileName: string; content: string }) => (_req: Request, res: Response, next: NextFunction) => {
  try {
    const { fileName, content } = build()
    res.setHeader('Content-Type', 'text/csv; charset=utf-8')
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`)
    res.status(200).send(content)
  } catch (error) {
    next(error)
  }
}

// applicants
export const applicantStats = handle((_req, t) => onboarding.applicantStatsUseCase(t))
export const applicantList = handle((req, t) =>
  onboarding.applicantListUseCase(
    { ...paging(req), batch_id: queryNumber(req.query.batch_id), offer_status: text(req.query.offer_status) as onboarding.TOfferStatus | undefined, unbatched: truthy(req.query.unbatched) },
    t,
  ),
)
export const applicantGet = handle((req, t) => onboarding.applicantGetUseCase(Number(req.params.id), t))
export const applicantCreate = handle<PostApiV1HrmsOnboardingApplicantsBody>((req, t) => onboarding.applicantCreateUseCase(req.body, actorOf(req), t))
export const applicantUpdate = handle<PutApiV1HrmsOnboardingApplicantsIdBody>((req, t) => onboarding.applicantUpdateUseCase(Number(req.params.id), req.body, actorOf(req), t))
export const applicantDelete = handle((req, t) => onboarding.applicantDeleteUseCase(Number(req.params.id), actorOf(req), t))
export const applicantOfferStatus = handle<PutApiV1HrmsOnboardingApplicantsIdOfferStatusBody>((req, t) => onboarding.applicantOfferStatusUseCase(Number(req.params.id), req.body.offer_status, actorOf(req), t))
export const applicantBuddy = handle<PutApiV1HrmsOnboardingApplicantsIdBuddyBody>((req, t) => onboarding.applicantBuddyUseCase(Number(req.params.id), req.body.buddy_employee_id ?? null, actorOf(req), t))
export const applicantConvert = handle<PostApiV1HrmsOnboardingApplicantsIdConvertBody>((req, t) => onboarding.applicantConvertUseCase(Number(req.params.id), req.body, actorOf(req), t))
export const applicantOfferLetter = handle<PostApiV1HrmsOnboardingApplicantsIdOfferLetterBody>((req, t) => letters.generateOfferLetter(Number(req.params.id), actorOf(req), t, req.body?.template_id ?? null))
export const applicantBulkTemplate = csv(onboarding.applicantBulkTemplateUseCase)
export const applicantBulkUpload = handle((req, t) =>
  onboarding.applicantBulkUploadUseCase(req.file, truthy(req.body?.dry_run ?? req.query.dry_run), actorOf(req), t),
)

// onboarding templates
export const onboardingTemplateList = handle((req, t) => onboarding.onboardingTemplateListUseCase(paging(req), t))
export const onboardingTemplateActive = handle((_req, t) => onboarding.onboardingTemplateActiveUseCase(t))
export const onboardingTemplateSave = handle<PostApiV1HrmsOnboardingTemplatesBody>((req, t) => onboarding.onboardingTemplateSaveUseCase(idOf(req), req.body, actorOf(req), t))
export const onboardingTemplateDelete = handle((req, t) => onboarding.onboardingTemplateDeleteUseCase(Number(req.params.id), actorOf(req), t))

// onboarding batches
export const batchList = handle((req, t) => onboarding.batchListUseCase({ ...paging(req), status: text(req.query.status) }, t))
export const batchGet = handle((req, t) => onboarding.batchGetUseCase(Number(req.params.id), t))
export const batchSave = handle<PostApiV1HrmsOnboardingBatchesBody>((req, t) => onboarding.batchSaveUseCase(idOf(req), req.body, actorOf(req), t))
export const batchDelete = handle((req, t) => onboarding.batchDeleteUseCase(Number(req.params.id), actorOf(req), t))
export const batchApplicants = handle<PutApiV1HrmsOnboardingBatchesIdApplicantsBody>((req, t) => onboarding.batchApplicantsSetUseCase(Number(req.params.id), req.body.applicant_ids, actorOf(req), t))

// letter templates
export const letterTemplateList = handle((req, t) => letters.letterTemplateListUseCase({ ...paging(req), letter_type: req.query.letter_type as letters.TLetterType }, t))
export const letterTemplateGet = handle((req, t) => letters.letterTemplateGetUseCase(Number(req.params.id), t))
export const letterPlaceholders = handle(async (req) => letters.letterPlaceholdersUseCase(req.query.letter_type as letters.TLetterType))
export const letterTemplateDelete = handle((req, t) => letters.letterTemplateDeleteUseCase(Number(req.params.id), actorOf(req), t))

const IMAGE_TYPES = ['image/png', 'image/jpeg']

/** multipart form: the template fields, with an optional background image and signature image */
export const letterTemplateSave = async (req: Request<ParamsDictionary, unknown, PostApiV1HrmsLetterTemplatesBody>, res: Response, next: NextFunction) => {
  try {
    const files = (req.files ?? {}) as Record<string, Express.Multer.File[] | undefined>
    const images: letters.TLetterTemplateImages = {}
    for (const key of ['background_image', 'signature_image'] as const) {
      const file = files[key]?.[0]
      if (!file) continue
      if (!IMAGE_TYPES.includes(file.mimetype) || file.size > 10 * 1024 * 1024) throw badRequestError('Upload a JPG or PNG image of at most 10 MB')
      const [path] = await uploadFilesToS3([file], 'onboarding-letters', 'templates')
      images[key] = path ?? null
    }
    return runLeaveUseCase(res, next, (t) => letters.letterTemplateSaveUseCase(idOf(req), req.body ?? {}, images, actorOf(req), t))
  } catch (error) {
    next(error)
  }
}

// letter requests
export const letterRequestList = handle((req, t) =>
  letters.letterRequestListUseCase({ ...paging(req), letter_type: req.query.letter_type as letters.TLetterType, status: text(req.query.status) }, actorOf(req), t),
)
export const letterRequestDecision = handle<PostApiV1HrmsLetterRequestsIdDecisionBody>((req, t) => letters.letterRequestDecisionUseCase(Number(req.params.id), req.body, actorOf(req), t))
export const letterRequestCancel = handle((req, t) => letters.letterRequestCancelUseCase(Number(req.params.id), actorOf(req), t))
export const letterSend = handle<PostApiV1HrmsLetterRequestsIdSendBody>((req, t) => letters.letterSendUseCase(Number(req.params.id), req.body.delivery_mode, actorOf(req), t))

/** the printable letter as an HTML page */
export const letterPreview = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const html = await MySQLCommonRepository.wrapInWorkUnitCtx((t: Transaction) => letters.letterPreviewUseCase(Number(req.params.id), t))
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    res.status(200).send(html)
  } catch (error) {
    next(error)
  }
}

// confirmation
export const confirmationPolicyList = handle((req, t) => confirmation.confirmationPolicyListUseCase(paging(req), t))
export const confirmationPolicyActive = handle((_req, t) => confirmation.confirmationPolicyActiveUseCase(t))
export const confirmationPolicyGet = handle((req, t) => confirmation.confirmationPolicyGetUseCase(Number(req.params.id), t))
export const confirmationPolicySave = handle<PostApiV1HrmsConfirmationPoliciesBody>((req, t) =>
  confirmation.confirmationPolicySaveUseCase(
    idOf(req),
    {
      ...req.body,
      // the validation gives these their default; the YAML marks them optional
      designation_ids: req.body.designation_ids ?? [],
      attach_verification: req.body.attach_verification ?? 0,
      attach_confirmation_letter: req.body.attach_confirmation_letter ?? 0,
      appraise_employee: req.body.appraise_employee ?? 0,
      reminder_enabled: req.body.reminder_enabled ?? 0,
      reminder_days: req.body.reminder_days ?? [],
    },
    actorOf(req),
    t,
  ),
)
export const confirmationPolicyDelete = handle((req, t) => confirmation.confirmationPolicyDeleteUseCase(Number(req.params.id), actorOf(req), t))
export const confirmationList = handle((req, t) =>
  confirmation.confirmationListUseCase(
    { ...paging(req), status: text(req.query.status), scope: text(req.query.scope) as 'probation' | 'all' | undefined, organization_id: queryNumber(req.query.organization_id) },
    t,
  ),
)
export const confirmationRequestCreate = handle<PostApiV1HrmsConfirmationRequestsBody>((req, t) => confirmation.confirmationRequestCreateUseCase(req.body, actorOf(req), t))
export const confirmationRequestList = handle((req, t) =>
  confirmation.confirmationRequestListUseCase(
    { ...paging(req), request_type: (text(req.query.request_type) ?? 'confirmation') as 'confirmation' | 'extension', status: text(req.query.status) },
    actorOf(req),
    t,
  ),
)
export const confirmationRequestDecision = handle<PostApiV1HrmsConfirmationRequestsIdDecisionBody>((req, t) => confirmation.confirmationRequestDecisionUseCase(Number(req.params.id), req.body, actorOf(req), t))
export const confirmationBulkTemplate = csv(confirmation.confirmationBulkTemplateUseCase)
export const confirmationBulkUpload = handle((req, t) => {
  const policyId = Number(req.body?.policy_id ?? req.query.policy_id)
  if (!policyId) throw badRequestError('Choose the confirmation policy')
  return confirmation.confirmationBulkUploadUseCase(req.file, policyId, truthy(req.body?.dry_run ?? req.query.dry_run), actorOf(req), t)
})
export const confirmationLettersBulkSend = handle<PostApiV1HrmsConfirmationLettersBulkSendBody>((req, t) => confirmation.confirmationLettersBulkSendUseCase(req.body, actorOf(req), t))
