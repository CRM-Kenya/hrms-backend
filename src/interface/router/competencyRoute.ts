import { NextFunction, Request, Response, Router } from 'express'
import { Transaction } from 'sequelize'
import { validation } from '@/infrastructure/helpers/validator'
import { requireHrAdmin as hr } from '@/application/utils/middlewares/requireHrAdmin'
import { successResponse } from '@/infrastructure/helpers/response'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import * as setup from '@/application/useCase/hrms/competencySetupUseCase'
import * as role from '@/application/useCase/hrms/competencyRoleUseCase'
import * as assess from '@/application/useCase/hrms/competencyAssessmentUseCase'
import * as my from '@/application/useCase/hrms/competencyMyUseCase'
import { queryNumber, runLeaveUseCase } from '../controller/hrms/leaveDeps'
import * as s from '../validation/hrms/competencySchema'

const actorOf = (req: Request) => Number(req.user?.employee_id)
const idOf = (req: Request) => Number(req.params.id)
const paging = (req: Request) => ({ page: queryNumber(req.query.page) ?? 1, pageSize: queryNumber(req.query.pageSize) ?? 10 })
const idList = (value: unknown) => String(value ?? '').split(',').map(Number).filter(Boolean)

/** reads run without a transaction, so their queries can go in parallel */
const read = (work: (req: Request) => Promise<unknown>) => async (req: Request, res: Response, next: NextFunction) => {
  try {
    successResponse(res, StatusCodes.OK, await work(req))
  } catch (error) {
    next(error)
  }
}
const write = (work: (req: Request, transaction: Transaction) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => work(req, t))

const routes = Router()
const byId = validation(s.idSchema)

// Self Service (the signed-in employee only)
routes.get('/my', read((req) => my.myCompetencyUseCase(actorOf(req))))
routes.post('/my/review-requests', validation(s.myRequestSchema), write((req, t) => my.myReviewRequestUseCase(req.body, actorOf(req), t)))
routes.get('/my/team', read((req) => assess.teamAssessmentsUseCase(actorOf(req))))
routes.put('/my/team/assessments/:id/ratings', validation(s.ratingsSchema), write((req, t) => assess.assessmentRateUseCase(idOf(req), req.body.items, 'supervisor', actorOf(req), t)))
routes.post('/my/team/assessments/:id/complete', byId, write((req, t) => assess.assessmentCompleteUseCase(idOf(req), actorOf(req), t, 'supervisor')))
routes.put('/my/assessments/:id/ratings', validation(s.ratingsSchema), write((req, t) => assess.assessmentRateUseCase(idOf(req), req.body.items, 'employee', actorOf(req), t)))

// HRMS > Competency (HR only)
routes.get('/categories', hr, read(() => setup.categoryListUseCase()))
routes.post('/categories', hr, validation(s.categorySchema), write((req, t) => setup.categorySaveUseCase(null, req.body, actorOf(req), t)))
routes.put('/categories/status', hr, validation(s.statusSchema), write((req, t) => setup.categoryStatusUseCase(req.body, actorOf(req), t)))
routes.put('/categories/:id', hr, validation(s.categorySchema), write((req, t) => setup.categorySaveUseCase(idOf(req), req.body, actorOf(req), t)))
routes.delete('/categories/:id', hr, byId, write((req, t) => setup.categoryDeleteUseCase(idOf(req), t)))

routes.get('/competencies', hr, read(() => setup.competencyListUseCase()))
routes.post('/competencies', hr, validation(s.competencySchema), write((req, t) => setup.competencySaveUseCase(null, req.body, actorOf(req), t)))
routes.post('/competencies/bulk-upload', hr, validation(s.libraryUploadSchema), write((req, t) => setup.competencyBulkUploadUseCase(req.body.rows, Boolean(req.body.dry_run), actorOf(req), t)))
routes.put('/competencies/status', hr, validation(s.statusSchema), write((req, t) => setup.competencyStatusUseCase(req.body, actorOf(req), t)))
routes.put('/competencies/:id', hr, validation(s.competencySchema), write((req, t) => setup.competencySaveUseCase(idOf(req), req.body, actorOf(req), t)))
routes.delete('/competencies/:id', hr, byId, write((req, t) => setup.competencyDeleteUseCase(idOf(req), t)))

routes.get('/settings', hr, read(() => setup.settingsGetUseCase()))
routes.put('/settings', hr, validation(s.settingsSchema), write((req, t) => setup.settingsSaveUseCase(req.body, actorOf(req), t)))
routes.get('/bulk-actions', hr, validation(s.pagingSchema), read((req) => setup.bulkActionListUseCase(paging(req))))

routes.get('/role-competencies', hr, validation(s.roleQuerySchema), read((req) => role.roleCompetencyListUseCase(Number(req.query.department_id), Number(req.query.job_role_id))))
routes.post('/role-competencies/bulk-upload', hr, validation(s.roleUploadSchema), write((req, t) => role.roleBulkUploadUseCase({ ...req.body, dry_run: Boolean(req.body.dry_run) }, actorOf(req), t)))
routes.get('/role-uploads', hr, validation(s.pagingSchema), read((req) => role.roleUploadListUseCase(paging(req))))

routes.get('/assessments/summary', hr, validation(s.summarySchema), read((req) => assess.assessmentSummaryUseCase(idList(req.query.employee_ids))))
routes.get('/assessments/employee/:employee_id', hr, validation(s.employeeIdSchema), read((req) => assess.employeeAssessmentsUseCase(Number(req.params.employee_id))))
routes.get('/assessments/:id', hr, byId, read((req) => assess.assessmentGetUseCase(idOf(req))))
routes.post('/assessments', hr, validation(s.startSchema), write((req, t) => assess.assessmentStartUseCase(req.body, actorOf(req), t)))
routes.put('/assessments/:id/ratings', hr, validation(s.ratingsSchema), write((req, t) => assess.assessmentRateUseCase(idOf(req), req.body.items, 'hr', actorOf(req), t)))
routes.post('/assessments/:id/complete', hr, byId, write((req, t) => assess.assessmentCompleteUseCase(idOf(req), actorOf(req), t)))
routes.post('/assessments/:id/cancel', hr, byId, write((req, t) => assess.assessmentCancelUseCase(idOf(req), actorOf(req), t)))

routes.get('/review-requests', hr, validation(s.pagingSchema), read((req) => assess.reviewRequestListUseCase({ ...paging(req), status: typeof req.query.status === 'string' ? req.query.status : undefined })))
routes.post('/review-requests/:id/decision', hr, validation(s.decisionSchema), write((req, t) => assess.reviewRequestDecisionUseCase(idOf(req), req.body, actorOf(req), t)))

routes.get('/employee-analysis', hr, validation(s.analysisSchema), read((req) => assess.employeeAnalysisUseCase(idList(req.query.employee_ids))))
routes.get('/gap-analysis', hr, validation(s.gapSchema), read((req) => assess.gapAnalysisUseCase(Number(req.query.competency_id))))
routes.get('/saved-analyses', hr, read(() => assess.savedAnalysisListUseCase()))
routes.post('/saved-analyses', hr, validation(s.savedAnalysisSchema), write((req, t) => assess.savedAnalysisSaveUseCase(req.body, actorOf(req), t)))
routes.delete('/saved-analyses/:id', hr, byId, write((req, t) => assess.savedAnalysisDeleteUseCase(idOf(req), t)))

export const competencyRoute = routes
