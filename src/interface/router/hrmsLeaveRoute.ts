import { Router } from 'express'
import { validation } from '@/infrastructure/helpers/validator'
import { requireHrAdmin as hr } from '@/application/utils/middlewares/requireHrAdmin'
import upload from '@/application/utils/middlewares/multerMiddleware'
import { bulkUploadFile } from '@/application/utils/middlewares/bulkUploadMiddleware'
import {
  leavePolicyCreateSchema,
  leavePolicyEditSchema,
  leavePolicyStatusSchema,
} from '../validation/hrms/leavePolicySchema'
import {
  leaveApplySchema,
  leaveCalculateSchema,
  leaveCancelSchema,
  leaveDecisionSchema,
  leaveEditSchema,
  leaveIdParamSchema,
  leaveMyResumptionSchema,
  leaveReliefOfficerSchema,
  leaveReliefRespondSchema,
  leaveRerouteSchema,
  leaveResumptionDecisionSchema,
} from '../validation/leaveRequestSchema'
import { leavePlanBlockSchema, leavePlanSubmitSchema } from '../validation/leaveBalanceSchema'
import {
  leaveAdjustmentBulkActionSchema,
  leaveAdjustmentCreateSchema,
  leaveAdjustmentEditSchema,
} from '../validation/hrms/leaveDayAdjustmentSchema'
import { leaveSettingSaveSchema } from '../validation/hrms/leaveSettingSchema'
import {
  getLeavePolicyController,
  leavePaygradeListController,
  leavePolicyActiveListController,
  leavePolicyBulkTemplateController,
  leavePolicyBulkUploadController,
  leavePolicyCreateController,
  leavePolicyDeleteController,
  leavePolicyEditController,
  leavePolicyListController,
  leavePolicyStatusController,
} from '../controller/hrms/leavePolicyController'
import {
  leaveDashboardController,
  leaveHistoryBulkTemplateController,
  leaveHistoryBulkUploadController,
  leaveRequestAdminListController,
  leaveRequestApprovalsController,
  leaveRequestApproveController,
  leaveRequestDeclineController,
  leaveRequestDetailsController,
  leaveRequestNudgeController,
  leaveRequestReliefOfficerController,
  leaveRequestRerouteController,
  myLeaveApplyController,
  myLeaveApprovalsController,
  myLeaveCalculateController,
  myLeaveRoutingCheckController,
  myLeaveCancelController,
  myLeaveEditController,
  myLeavePoliciesController,
  myLeaveRequestListController,
  myLeaveResumptionController,
  reliefRequestListController,
  myTeamLeaveController,
  reliefRequestRespondController,
  resumptionRequestDecideController,
  resumptionRequestListController,
} from '../controller/leaveRequestController'
import {
  employeeLeaveSummaryController,
  leaveBalanceExportController,
  leaveBalanceListController,
  myLeaveBalancesController,
} from '../controller/leaveBalanceController'
import {
  addLeavePlanBlockController,
  approveLeavePlanController,
  declineLeavePlanController,
  deleteLeavePlanBlockController,
  leavePlanHistoryController,
  myLeavePlanController,
  submitLeavePlanController,
} from '../controller/leavePlanController'
import {
  additionalDaysBulkTemplateController,
  additionalDaysBulkUploadController,
  leaveAdjustmentControllers,
} from '../controller/hrms/leaveDayAdjustmentController'
import { leaveSettingListController, leaveSettingSaveController } from '../controller/hrms/leaveSettingController'
import { publicHolidayCreateSchema, publicHolidayEditSchema } from '../validation/hrms/publicHolidaySchema'
import {
  getPublicHolidayController,
  publicHolidayCreateController,
  publicHolidayDeleteController,
  publicHolidayEditController,
  publicHolidayListController,
} from '../controller/hrms/publicHolidayController'
import { TLeaveAdjustmentType } from '@/application/port/mysql/hrms/mySqlLeaveDayAdjustmentRepoPort'

/** B107 Leave Management, mounted at /api/v1/hrms/leave */
const routes = Router()
const proofUpload = upload.fields([{ name: 'files', maxCount: 10 }])
// leave uploads: .csv only, max 20MB (Bulk Upload Leave Policy / Upload Leave History / Additional days)
const leaveCsvUpload = bulkUploadFile('file', { maxFileSizeMb: 20, extensions: ['.csv'] })

// Dashboard
routes.get('/dashboard', hr, leaveDashboardController)

// Leave policies (Information, Approval and Paygrades steps)
routes.get('/paygrades', hr, leavePaygradeListController)
routes.get('/policies', hr, leavePolicyListController)
routes.post('/policies', hr, validation(leavePolicyCreateSchema), leavePolicyCreateController)
routes.get('/policies/active', hr, leavePolicyActiveListController)
routes.get('/policies/bulk-upload/template', hr, leavePolicyBulkTemplateController)
routes.post('/policies/bulk-upload', hr, leaveCsvUpload, leavePolicyBulkUploadController)
routes.get('/policies/:id', hr, getLeavePolicyController)
routes.put('/policies/:id', hr, validation(leavePolicyEditSchema), leavePolicyEditController)
routes.delete('/policies/:id', hr, leavePolicyDeleteController)
routes.put('/policies/:id/status', hr, validation(leavePolicyStatusSchema), leavePolicyStatusController)

// Leave requests: list, re-route and relief officer changes are HR only; details / approvals check who is involved;
// approve / decline are checked by the approval engine (current approver, candidate or delegate)
routes.get('/requests', hr, leaveRequestAdminListController)
routes.get('/requests/:id', leaveRequestDetailsController)
routes.get('/requests/:id/approvals', leaveRequestApprovalsController)
routes.put('/requests/:id/approve', validation(leaveDecisionSchema), leaveRequestApproveController)
routes.put('/requests/:id/decline', validation(leaveDecisionSchema), leaveRequestDeclineController)
routes.put('/requests/:id/re-route', hr, validation(leaveRerouteSchema), leaveRequestRerouteController)
routes.post('/requests/:id/nudge', validation(leaveIdParamSchema), leaveRequestNudgeController)
routes.put('/requests/:id/relief-officer', hr, validation(leaveReliefOfficerSchema), leaveRequestReliefOfficerController)

// Self service (logged-in employee)
routes.get('/my/policies', myLeavePoliciesController)
routes.get('/my/balances', myLeaveBalancesController)
routes.post('/my/requests/calculate', validation(leaveCalculateSchema), myLeaveCalculateController)
routes.post('/my/requests/routing-check', validation(leaveCalculateSchema), myLeaveRoutingCheckController)
routes.get('/my/requests', myLeaveRequestListController)
routes.post('/my/requests', proofUpload, validation(leaveApplySchema), myLeaveApplyController)
routes.put('/my/requests/:id', proofUpload, validation(leaveEditSchema), myLeaveEditController)
routes.put('/my/requests/:id/cancel', validation(leaveCancelSchema), myLeaveCancelController)
routes.put('/my/requests/:id/resumption', validation(leaveMyResumptionSchema), myLeaveResumptionController)
routes.get('/my/approvals', myLeaveApprovalsController)
routes.get('/my/team-leave', myTeamLeaveController)

// Leave plans
routes.get('/my/plans', myLeavePlanController)
routes.post('/my/plans', validation(leavePlanBlockSchema), addLeavePlanBlockController)
routes.post('/my/plans/submit', validation(leavePlanSubmitSchema), submitLeavePlanController)
routes.delete('/my/plans/:id', deleteLeavePlanBlockController)
routes.get('/plans/history', hr, leavePlanHistoryController)
routes.put('/plans/:id/approve', validation(leaveDecisionSchema), approveLeavePlanController)
routes.put('/plans/:id/decline', validation(leaveDecisionSchema), declineLeavePlanController)

// Relief officer
routes.get('/relief-requests', reliefRequestListController)
routes.put('/relief-requests/:id', validation(leaveReliefRespondSchema), reliefRequestRespondController)

// Resumption
routes.get('/resumption-requests', resumptionRequestListController)
routes.put('/resumption-requests/:id', validation(leaveResumptionDecisionSchema), resumptionRequestDecideController)

// Balances
routes.get('/balances', hr, leaveBalanceListController)
routes.get('/balances/export', hr, leaveBalanceExportController)
routes.get('/employees/:employee_id/summary', employeeLeaveSummaryController)

// Leave history upload
routes.get('/history/bulk-upload/template', hr, leaveHistoryBulkTemplateController)
routes.post('/history/bulk-upload', hr, leaveCsvUpload, leaveHistoryBulkUploadController)

// Reserved, additional and blocked leave days
const adjustmentRoutes = (path: string, type: TLeaveAdjustmentType) => {
  const controllers = leaveAdjustmentControllers(type)
  routes.get(path, hr, controllers.list)
  routes.post(path, hr, validation(leaveAdjustmentCreateSchema(type)), controllers.create)
  routes.post(`${path}/bulk-action`, hr, validation(leaveAdjustmentBulkActionSchema), controllers.bulkAction)
  routes.get(`${path}/:id`, hr, controllers.get)
  routes.put(`${path}/:id`, hr, validation(leaveAdjustmentEditSchema(type)), controllers.edit)
  routes.delete(`${path}/:id`, hr, controllers.remove)
}
routes.get('/additional-days/bulk-upload/template', hr, additionalDaysBulkTemplateController)
routes.post('/additional-days/bulk-upload', hr, leaveCsvUpload, additionalDaysBulkUploadController)
adjustmentRoutes('/reserved-days', 'reserved')
adjustmentRoutes('/additional-days', 'additional')
adjustmentRoutes('/blocked-days', 'blocked')

// Settings
routes.get('/settings', leaveSettingListController)
routes.put('/settings', hr, validation(leaveSettingSaveSchema), leaveSettingSaveController)

// Public holidays (rows of holidays_setting; Global Settings keeps using /api/v1/master/holiday-setting)
routes.get('/public-holidays', publicHolidayListController)
routes.post('/public-holidays', hr, validation(publicHolidayCreateSchema), publicHolidayCreateController)
routes.get('/public-holidays/:id', getPublicHolidayController)
routes.put('/public-holidays/:id', hr, validation(publicHolidayEditSchema), publicHolidayEditController)
routes.delete('/public-holidays/:id', hr, publicHolidayDeleteController)

export const hrmsLeaveRoute = routes
