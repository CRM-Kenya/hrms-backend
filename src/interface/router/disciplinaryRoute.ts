import { NextFunction, Request, Response, Router } from 'express'
import { Transaction } from 'sequelize'
import { validation } from '@/infrastructure/helpers/validator'
import { requireHrAdmin as hr } from '@/application/utils/middlewares/requireHrAdmin'
import upload from '@/application/utils/middlewares/multerMiddleware'
import { successResponse } from '@/infrastructure/helpers/response'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import { uploadFilesToS3 } from '@/application/utils/common/uploadsFiles'
import { badRequestError } from '@/application/useCase/hrms/employeeCommon'
import * as setup from '@/application/useCase/hrms/disciplinarySetupUseCase'
import * as record from '@/application/useCase/hrms/disciplinaryRecordUseCase'
import * as my from '@/application/useCase/hrms/disciplinaryMyUseCase'
import { queryNumber, runLeaveUseCase } from '../controller/hrms/leaveDeps'
import * as s from '../validation/hrms/disciplinarySchema'

const actorOf = (req: Request) => Number(req.user?.employee_id)
const idOf = (req: Request) => (req.params.id ? Number(req.params.id) : null)
const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : undefined)
const paging = (req: Request) => ({
  page: queryNumber(req.query.page) ?? 1,
  pageSize: queryNumber(req.query.pageSize) ?? 10,
  search: text(req.query.search),
})

/** reads run without a transaction, so their queries can go in parallel */
const read = (work: (req: Request) => Promise<unknown>) => async (req: Request, res: Response, next: NextFunction) => {
  try {
    successResponse(res, StatusCodes.OK, await work(req))
  } catch (error) {
    next(error)
  }
}
const write =
  (work: (req: Request, transaction: Transaction) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) =>
    runLeaveUseCase(res, next, (t) => work(req, t))

const FILE_TYPES = /\.(png|jpe?g|docx?|pdf|xlsx?|csv)$/i

const uploadFile = async (req: Request, res: Response, next: NextFunction) => {
  const file = req.file
  if (!file || !FILE_TYPES.test(file.originalname) || file.size > 3 * 1024 * 1024) {
    return next(badRequestError('Attach a PNG, JPG, Word, PDF, Excel or CSV file of at most 3 MB'))
  }
  try {
    const name = file.originalname
    const [path] = await uploadFilesToS3([file], 'disciplinary', 'files')
    res.status(200).json({ name, path })
  } catch (error) {
    next(error)
  }
}

const routes = Router()
const list = validation(s.listSchema)
const byId = validation(s.idSchema)

// Self Service (the signed-in employee only). Options and uploads are also used there
routes.get('/my', read((req) => my.myRecordsUseCase(actorOf(req))))
routes.post('/my/concerns', validation(s.concernSchema), write((req, t) => my.myConcernUseCase(req.body, actorOf(req), t)))
routes.post('/my/concerns/:id/withdraw', byId, write((req, t) => my.myWithdrawUseCase(Number(req.params.id), actorOf(req), t)))
routes.post('/my/queries/:id/respond', validation(s.respondSchema), write((req, t) => my.myQueryRespondUseCase(Number(req.params.id), req.body, actorOf(req), t)))
routes.post('/my/appeals', validation(s.appealSchema), write((req, t) => my.myAppealUseCase(req.body, actorOf(req), t)))
routes.post('/files', upload.single('file'), uploadFile)

// HRMS > Disciplinary Management (HR only)
routes.get('/overview', hr, validation(s.overviewSchema), read((req) => record.overviewUseCase(queryNumber(req.query.year) ?? new Date().getFullYear())))
routes.get('/options', hr, read(() => setup.optionsUseCase()))

routes.get('/cases', hr, list, read((req) =>
  record.caseListUseCase({
    ...paging(req),
    case_type: text(req.query.case_type),
    status: text(req.query.status),
    severity: queryNumber(req.query.severity),
    scope: text(req.query.scope),
  }),
))
routes.get('/cases/:id', hr, byId, read((req) => record.caseGetUseCase(Number(req.params.id))))
routes.post('/cases', hr, validation(s.caseCreateSchema), write((req, t) => record.caseSaveUseCase(null, req.body, actorOf(req), t)))
routes.put('/cases/:id', hr, validation(s.caseEditSchema), write((req, t) => record.caseSaveUseCase(idOf(req), req.body, actorOf(req), t)))
routes.post('/cases/:id/action', hr, validation(s.caseActionSchema), write((req, t) => record.caseActionUseCase(Number(req.params.id), req.body, actorOf(req), t)))
routes.post('/cases/:id/comments', hr, validation(s.commentSchema), write((req, t) => record.caseCommentUseCase(Number(req.params.id), req.body, actorOf(req), t)))
routes.post('/cases/:id/meetings', hr, validation(s.meetingSchema), write((req, t) => record.meetingSaveUseCase(Number(req.params.id), req.body, actorOf(req), t)))

routes.get('/queries', hr, list, read((req) => record.queryListUseCase({ ...paging(req), status: text(req.query.status) })))
routes.post('/queries', hr, validation(s.queryIssueSchema), write((req, t) => record.queryIssueUseCase(req.body, actorOf(req), t)))
routes.post('/queries/:id/close', hr, byId, write((req, t) => record.queryCloseUseCase(Number(req.params.id), actorOf(req), t)))

routes.get('/sanctions', hr, list, read((req) => record.sanctionListUseCase(paging(req))))
routes.post('/sanctions/upload', hr, validation(s.sanctionUploadSchema), write((req, t) => record.sanctionUploadUseCase(req.body, actorOf(req), t)))

routes.get('/appeals', hr, list, read((req) => record.appealListUseCase({ ...paging(req), status: text(req.query.status) })))
routes.post('/appeals/:id/decision', hr, validation(s.appealDecisionSchema), write((req, t) => record.appealDecideUseCase(Number(req.params.id), req.body, actorOf(req), t)))

routes.get('/admins', hr, read(() => setup.adminListUseCase()))
routes.post('/admins', hr, validation(s.adminSchema), write((req, t) => setup.adminAddUseCase(req.body, actorOf(req), t)))
routes.delete('/admins/:id', hr, byId, write((req, t) => setup.adminRemoveUseCase(Number(req.params.id), actorOf(req), t)))

routes.get('/offences', hr, read(() => setup.offenceListUseCase()))
routes.post('/offences', hr, validation(s.offenceCreateSchema), write((req, t) => setup.offenceSaveUseCase(null, req.body, actorOf(req), t)))
routes.put('/offences/:id', hr, validation(s.offenceEditSchema), write((req, t) => setup.offenceSaveUseCase(idOf(req), req.body, actorOf(req), t)))
routes.delete('/offences/:id', hr, byId, write((req, t) => setup.offenceDeleteUseCase(Number(req.params.id), actorOf(req), t)))

routes.post('/categories', hr, validation(s.categoryCreateSchema), write((req, t) => setup.categorySaveUseCase(null, req.body, actorOf(req), t)))
routes.put('/categories/:id', hr, validation(s.categoryEditSchema), write((req, t) => setup.categorySaveUseCase(idOf(req), req.body, actorOf(req), t)))
routes.delete('/categories/:id', hr, byId, write((req, t) => setup.categoryDeleteUseCase(Number(req.params.id), actorOf(req), t)))

routes.get('/sanction-types', hr, read(async () => setup.sanctionTypeListUseCase()))
routes.post('/sanction-types', hr, validation(s.sanctionTypeCreateSchema), write((req, t) => setup.sanctionTypeSaveUseCase(null, req.body, actorOf(req), t)))
routes.put('/sanction-types/:id', hr, validation(s.sanctionTypeEditSchema), write((req, t) => setup.sanctionTypeSaveUseCase(idOf(req), req.body, actorOf(req), t)))
routes.delete('/sanction-types/:id', hr, byId, write((req, t) => setup.sanctionTypeDeleteUseCase(Number(req.params.id), actorOf(req), t)))

routes.get('/terms', hr, read(() => setup.termListUseCase()))
routes.put('/terms', hr, validation(s.termSchema), write((req, t) => setup.termSaveUseCase(req.body, actorOf(req), t)))

routes.get('/settings', hr, read(() => setup.settingsGetUseCase()))
routes.put('/settings', hr, validation(s.settingSchema), write((req, t) => setup.settingSaveUseCase(req.body.key, req.body.value, actorOf(req), t)))

routes.get('/letter-templates', hr, list, read(async (req) => setup.templateListUseCase(text(req.query.search))))
routes.get('/letter-templates/:id', hr, byId, read((req) => setup.templateGetUseCase(Number(req.params.id))))
routes.post('/letter-templates', hr, validation(s.templateCreateSchema), write((req, t) => setup.templateSaveUseCase(null, req.body, actorOf(req), t)))
routes.put('/letter-templates/:id', hr, validation(s.templateEditSchema), write((req, t) => setup.templateSaveUseCase(idOf(req), req.body, actorOf(req), t)))
routes.delete('/letter-templates/:id', hr, byId, write((req, t) => setup.templateDeleteUseCase(Number(req.params.id), actorOf(req), t)))

export const disciplinaryRoute = routes
