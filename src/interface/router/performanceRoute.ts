import { NextFunction, Request, Response, Router } from 'express'
import { Transaction } from 'sequelize'
import { validation } from '@/infrastructure/helpers/validator'
import { requireHrAdmin as hr } from '@/application/utils/middlewares/requireHrAdmin'
import { successResponse } from '@/infrastructure/helpers/response'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import * as p from '@/application/useCase/hrms/performanceUseCase'
import * as ev from '@/application/useCase/hrms/performanceEvaluationUseCase'
import * as ap from '@/application/useCase/hrms/performanceAppraisalUseCase'
import * as pt from '@/application/useCase/hrms/performanceParticipants'
import * as sh from '@/application/useCase/hrms/performanceSharedObjectives'
import * as org from '@/application/useCase/hrms/performanceOrganization'
import * as rp from '@/application/useCase/hrms/performanceReportUseCase'
import * as cal from '@/application/useCase/hrms/performanceCalibrationUseCase'
import { MySqlPerformanceCalibrationRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlPerformanceCalibrationRepository'
import { MySqlHrNotificationRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlHrNotificationRepository'
import { runLeaveUseCase } from '../controller/hrms/leaveDeps'
import * as s from '../validation/hrms/performanceSchema'

const actorOf = (req: Request) => Number(req.user?.employee_id)
const idOf = (req: Request) => Number(req.params.id)
const numberOf = (v: unknown) => (v === undefined || v === '' ? undefined : Number(v))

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

const calibrationDeps = { calibrationRepo: MySqlPerformanceCalibrationRepository, notificationRepo: MySqlHrNotificationRepository }

const routes = Router()
const byId = validation(s.idSchema)
const filterOf = (req: Request) => ({ cycle_id: numberOf(req.query.cycle_id), employee_id: numberOf(req.query.employee_id) })

// readable by every signed-in employee (the cycles and the setup lists show on Self Service too)
routes.get('/cycles', read((req) => p.recordListUseCase('cycles', {}, actorOf(req))))
routes.get('/my/organizations', read((req) => org.myOrganizationsUseCase(actorOf(req))))
routes.post('/participants/preview', hr, validation(s.participantsSchema), write((req, t) => pt.participantsPreviewUseCase(req.body, t, Number(req.body.organization_id) || null)))
routes.get('/settings', read(() => p.settingsListUseCase()))

// Self Service (the signed-in employee only)
routes.get('/my/cycles', read((req) => pt.myCycleIdsUseCase(actorOf(req))))
routes.get('/my/shared-objectives', read((req) => sh.mySharedObjectivesUseCase(actorOf(req))))
routes.post('/my/shared-objectives/:id/copy', validation(s.sharedCopySchema), write((req, t) => sh.mySharedObjectiveCopyUseCase(idOf(req), Number(req.body.cycle_id), actorOf(req), t)))
routes.get('/my/objectives', read((req) => p.myObjectiveListUseCase(actorOf(req))))
routes.post('/my/objectives', validation(s.myObjectivesSchema), write((req, t) => p.myObjectiveAddUseCase(req.body.items, req.body.state, actorOf(req), t)))
routes.post('/my/objectives/submit', validation(s.submitSchema), write((req, t) => p.myObjectiveSubmitUseCase(req.body.cycle_id, actorOf(req), t)))
routes.post('/my/objectives/duplicate', validation(s.duplicateSchema), write((req, t) => p.myObjectiveDuplicateUseCase(req.body.from_cycle_id, req.body.to_cycle_id, actorOf(req), t)))
routes.put('/my/objectives/:id', validation(s.myObjectivePatchSchema), write((req, t) => p.myObjectiveUpdateUseCase(idOf(req), p.omit(req.body, ['id']), actorOf(req), t)))
routes.delete('/my/objectives/:id', byId, write((req, t) => p.myObjectiveDeleteUseCase(idOf(req), actorOf(req), t)))
routes.get('/my/achievements', read((req) => p.myAchievementListUseCase(actorOf(req))))
routes.post('/my/achievements', validation(s.myAchievementSchema), write((req, t) => p.myAchievementAddUseCase(req.body, actorOf(req), t)))

routes.get('/my/pips', read((req) => ap.myPipListUseCase(actorOf(req))))
routes.get('/my/reviews', read((req) => ap.myReviewListUseCase(actorOf(req))))
routes.get('/my/appraisals', read((req) => ap.myAppraisalListUseCase(actorOf(req))))
routes.post('/my/appraisals', validation(s.appraisalSubmitSchema), write((req, t) => ap.appraisalSubmitUseCase(Number(req.body.cycle_id), actorOf(req), t)))
// direct supervisor (line manager)
// HR: where every appraisal is and moving the stuck ones
routes.get('/reports/appraisals', hr, validation(s.reportSchema), read((req) => rp.appraisalReportUseCase(Number(req.query.cycle_id))))
routes.get('/appraisals', hr, read((req) => ap.appraisalTrackingUseCase({ cycle_id: numberOf(req.query.cycle_id), status: req.query.status ? String(req.query.status) : undefined })))
routes.post('/appraisals/:id/advance', hr, validation(s.rejectSchema), write((req, t) => ap.appraisalForceAdvanceUseCase(idOf(req), req.body.comment, actorOf(req), t)))
// B302 calibration and moderation (HR), attestation and closing
routes.get('/calibration', hr, validation(s.reportSchema), read((req) => cal.calibrationListUseCase(calibrationDeps, Number(req.query.cycle_id))))
routes.post('/appraisals/:id/calibrate', hr, validation(s.calibrateSchema), write((req, t) => cal.appraisalCalibrateUseCase(calibrationDeps, idOf(req), { outcome: req.body.outcome, final_score: req.body.final_score, comment: req.body.comment }, actorOf(req), t)))
routes.post('/appraisals/:id/close', hr, validation(s.rejectSchema), write((req, t) => cal.appraisalCloseUseCase(calibrationDeps, idOf(req), req.body.comment, actorOf(req), t)))
routes.post('/my/appraisals/:id/attest', validation(s.attestSchema), write((req, t) => cal.appraisalAttestUseCase(calibrationDeps, idOf(req), { response: req.body.response, comment: req.body.comment }, actorOf(req), t)))
routes.post('/appraisals/:id/reopen', hr, validation(s.rejectSchema), write((req, t) => ap.appraisalReopenUseCase(idOf(req), req.body.comment, actorOf(req), t)))

routes.get('/my/team/appraisals', read((req) => ap.teamAppraisalListUseCase(actorOf(req))))
routes.put('/my/team/objectives/:id/rating', validation(s.teamRatingSchema), write((req, t) => ap.teamObjectiveRateUseCase(idOf(req), { rating: req.body.rating, comment: req.body.comment }, actorOf(req), t)))
routes.post('/my/team/appraisals/:id/complete', validation(s.appraisalCompleteSchema), write((req, t) => ap.appraisalCompleteUseCase(idOf(req), { comment: req.body.comment, potential: req.body.potential }, actorOf(req), t)))

routes.post('/my/team/appraisals/:id/reject', validation(s.rejectSchema), write((req, t) => ap.appraisalRejectUseCase(idOf(req), req.body.comment, actorOf(req), t)))
routes.get('/my/approvals', read((req) => ap.myApprovalListUseCase(actorOf(req))))
routes.post('/my/approvals/:id/decision', validation(s.decisionSchema), write((req, t) => ap.approvalDecisionUseCase(idOf(req), { action: req.body.action, comment: req.body.comment, recommendation_id: req.body.recommendation_id }, actorOf(req), t)))
routes.put('/my/team/appraisals/:id/potential', validation(s.potentialSchema), write((req, t) => ap.appraisalPotentialUseCase(idOf(req), req.body.potential, actorOf(req), t)))
routes.post('/my/team/appraisals/:id/reroute', validation(s.rerouteSchema), write((req, t) => ap.appraisalRerouteUseCase(idOf(req), req.body.reviewer_id, actorOf(req), t)))
routes.get('/my/evaluations', read((req) => ev.myEvaluationsUseCase(actorOf(req))))
routes.post('/my/evaluations', validation(s.nominationSchema), write((req, t) => ev.myNominationUseCase(req.body, actorOf(req), t)))
routes.put('/my/evaluations/:id', validation(s.evaluationCompleteSchema), write((req, t) => ev.evaluationCompleteUseCase(idOf(req), { rating: req.body.rating, comment: req.body.comment }, actorOf(req), t)))
routes.put('/my/reviews/:id/complete', validation(s.reviewTaskSchema), write((req, t) => ev.reviewTaskCompleteUseCase(idOf(req), req.body.score, actorOf(req), t)))

routes.get('/my/team/objective-requests', read((req) => p.teamObjectiveRequestListUseCase(actorOf(req))))
routes.put('/my/team/objective-requests/status', validation(s.requestStatusSchema), write((req, t) => p.objectiveRequestStatusUseCase(req.body.id, req.body.status, actorOf(req), t, 'supervisor')))

// HRMS > Performance (HR only)
routes.post('/cycles', hr, validation(s.cycleSchema), write((req, t) => p.recordCreateUseCase('cycles', req.body, actorOf(req), t)))
routes.put('/cycles/:id', hr, validation(s.cyclePatchSchema), write((req, t) => p.recordUpdateUseCase('cycles', idOf(req), req.body, actorOf(req), t)))
routes.delete('/cycles/:id', hr, byId, write((req, t) => p.recordDeleteUseCase('cycles', idOf(req), t)))

routes.put('/settings', hr, validation(s.keySchema), write((req, t) => p.settingSaveUseCase(req.body.key, req.body.value, actorOf(req), t)))

routes.get('/objectives', hr, validation(s.listQuerySchema), read((req) => p.recordListUseCase('objectives', filterOf(req))))
routes.post('/objectives', hr, validation(s.objectiveRowsSchema), write((req, t) => p.recordBulkCreateUseCase('objectives', req.body.rows, actorOf(req), t)))
routes.post('/objectives/:id/duplicate', hr, validation(s.objectiveCopyToSchema), write((req, t) => sh.objectiveDuplicateUseCase(idOf(req), req.body.to_scope, String(req.body.to_owner), actorOf(req), t)))
routes.put('/objectives/:id/status', hr, validation(s.objectiveStatusSchema), write((req, t) => p.recordUpdateUseCase('objectives', idOf(req), { status: req.body.status }, actorOf(req), t)))
routes.delete('/objectives/:id', hr, byId, write((req, t) => p.recordDeleteUseCase('objectives', idOf(req), t)))

routes.get('/backlog', hr, read(() => p.recordListUseCase('backlog')))
routes.post('/backlog', hr, validation(s.backlogSchema), write((req, t) => p.recordCreateUseCase('backlog', { active: true, ...req.body }, actorOf(req), t)))
routes.put('/backlog/:id', hr, validation(s.backlogPatchSchema), write((req, t) => p.recordUpdateUseCase('backlog', idOf(req), req.body, actorOf(req), t)))
routes.delete('/backlog/:id', hr, byId, write((req, t) => p.recordDeleteUseCase('backlog', idOf(req), t)))

routes.get('/achievements', hr, validation(s.listQuerySchema), read((req) => p.recordListUseCase('achievements', filterOf(req))))
routes.post('/achievements', hr, validation(s.achievementSchema), write((req, t) => p.recordCreateUseCase('achievements', { status: 'Verified', ...req.body }, actorOf(req), t)))
routes.put('/achievements/:id/status', hr, validation(s.achievementStatusSchema), write((req, t) => p.recordUpdateUseCase('achievements', idOf(req), { status: req.body.status }, actorOf(req), t)))
routes.delete('/achievements/:id', hr, byId, write((req, t) => p.recordDeleteUseCase('achievements', idOf(req), t)))

routes.get('/pips', hr, validation(s.listQuerySchema), read((req) => p.recordListUseCase('pips', filterOf(req))))
routes.post('/pips', hr, validation(s.pipSchema), write((req, t) => p.recordCreateUseCase('pips', { status: 'Active', ...req.body }, actorOf(req), t)))
routes.put('/pips/:id/status', hr, validation(s.pipStatusSchema), write((req, t) => p.recordUpdateUseCase('pips', idOf(req), { status: req.body.status }, actorOf(req), t)))
routes.delete('/pips/:id', hr, byId, write((req, t) => p.recordDeleteUseCase('pips', idOf(req), t)))

routes.get('/reviews', hr, validation(s.listQuerySchema), read((req) => p.recordListUseCase('reviews', filterOf(req))))
routes.post('/reviews', hr, validation(s.reviewSchema), write((req, t) => p.recordCreateUseCase('reviews', { status: 'Not started', score: null, ...req.body }, actorOf(req), t)))
routes.put('/reviews/:id', hr, validation(s.reviewPatchSchema), write((req, t) => p.recordUpdateUseCase('reviews', idOf(req), p.omit(req.body, ['id']), actorOf(req), t)))
routes.delete('/reviews/:id', hr, byId, write((req, t) => p.recordDeleteUseCase('reviews', idOf(req), t)))

routes.get('/scores', hr, validation(s.listQuerySchema), read((req) => p.recordListUseCase('scores', filterOf(req))))
routes.post('/scores', hr, validation(s.scoreRowsSchema), write((req, t) => p.recordBulkCreateUseCase('scores', req.body.rows, actorOf(req), t)))
routes.delete('/scores/:id', hr, byId, write((req, t) => p.recordDeleteUseCase('scores', idOf(req), t)))

routes.get('/objective-requests', hr, read(() => p.objectiveRequestListUseCase()))
routes.put('/objective-requests/status', hr, validation(s.requestStatusSchema), write((req, t) => p.objectiveRequestStatusUseCase(req.body.id, req.body.status, actorOf(req), t)))

routes.get('/bulk-actions', hr, read(() => p.bulkActionListUseCase()))
routes.post('/bulk-actions', hr, validation(s.bulkLogSchema), write((req, t) => p.bulkActionLogUseCase(req.body, actorOf(req), t)))

routes.get('/evaluations', hr, validation(s.cycleQuerySchema), read((req) => ev.evaluationListUseCase(numberOf(req.query.cycle_id))))
routes.post('/evaluations', hr, validation(s.evaluationCreateSchema), write((req, t) => ev.evaluationCreateUseCase(req.body, actorOf(req), t)))
routes.delete('/evaluations/:id', hr, byId, write((req, t) => ev.evaluationDeleteUseCase(idOf(req), t)))
routes.get('/nine-box', hr, validation(s.nineBoxQuerySchema), read((req) => ev.nineBoxUseCase(Number(req.query.cycle_id))))

export const performanceRoute = routes
