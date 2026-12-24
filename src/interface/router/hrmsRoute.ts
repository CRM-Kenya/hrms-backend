import { Router } from 'express'
import { disciplinaryRoute } from './disciplinaryRoute'
import { competencyRoute } from './competencyRoute'
import { performanceRoute } from './performanceRoute'
import { reportsAnalyticsRoute } from './reportsAnalyticsRoute'
import { validation } from '@/infrastructure/helpers/validator'
import {
  hrmsRoleCreateSchema,
  hrmsRoleEditSchema,
} from '../validation/hrms/hrmsRoleSchema'
import {
  assignAdminHrmsAccessCreateSchema,
  assignAdminHrmsAccessEditSchema,
  hrmsAdminSaveSchema,
  hrmsAdminCopySchema,
} from '../validation/hrms/assignAdminHrmsAccessSchema'
import {
  workflowCreateSchema,
  workflowEditSchema,
} from '../validation/hrms/workflowSchema'
import {
  requireHrAdmin as hr,
  scopeIfHrAdmin,
  scopeByViewer,
  requireHrAdminOrSelf as hrOrSelf,
  requireHrForProfileHrFields,
  requireHrForExtraHrFields,
  requireSystemControl,
} from '@/application/utils/middlewares/requireHrAdmin'
import {
  surveyQuestionCategoryCreateSchema,
  surveyQuestionCategoryEditSchema,
} from '../validation/hrms/surveyQuestionCategorySchema'
import {
  surveyQuestionCreateSchema,
  surveyQuestionEditSchema,
} from '../validation/hrms/surveyQuestionSchema'
import {
  surveyAdministrationCreateSchema,
  surveyAdministrationEditSchema,
  surveyCreateSchema,
  surveyEditSchema,
} from '../validation/hrms/surveySchema'
import {
  surveyAssignedQuestionAddSchema,
  surveyAssignedQuestionCompulsorySchema,
  surveyAssignedQuestionCopySchema,
  surveyAssignedQuestionOrderSchema,
} from '../validation/hrms/surveyAssignedQuestionSchema'
import { mySurveyAnswersSchema } from '../validation/hrms/mySurveySchema'
import {
  getHrmsRoleController,
  hrmsRoleActiveListController,
  hrmsRoleCreateController,
  hrmsRoleDeleteController,
  hrmsRoleEditController,
  hrmsRoleListController,
} from '../controller/hrms/hrmsRoleController'
import {
  assignAdminHrmsAccessByEmployeeController,
  assignAdminHrmsAccessCreateController,
  assignAdminHrmsAccessDeleteController,
  assignAdminHrmsAccessEditController,
  assignAdminHrmsAccessListController,
  getAssignAdminHrmsAccessController,
  hrmsAdminDeleteController,
  hrmsAdminDetailController,
  hrmsAdminListController,
  hrmsAdminSaveController,
  hrmsAdminCopyController,
  hrmsAdminExportController,
} from '../controller/hrms/assignAdminHrmsAccessController'
import {
  getWorkflowController,
  workflowActiveListController,
  workflowCreateController,
  workflowDeleteController,
  workflowEditController,
  workflowListController,
} from '../controller/hrms/workflowController'
import {
  getSurveyQuestionCategoryController,
  surveyQuestionCategoryActiveListController,
  surveyQuestionCategoryCreateController,
  surveyQuestionCategoryDeleteController,
  surveyQuestionCategoryEditController,
  surveyQuestionCategoryListController,
} from '../controller/hrms/surveyQuestionCategoryController'
import {
  getSurveyQuestionController,
  surveyQuestionActiveListController,
  surveyQuestionCreateController,
  surveyQuestionDeleteController,
  surveyQuestionEditController,
  surveyQuestionListController,
} from '../controller/hrms/surveyQuestionController'
import {
  getSurveyController,
  surveyCreateController,
  surveyDeleteController,
  surveyEditController,
  surveyListController,
} from '../controller/hrms/surveyController'
import {
  getSurveyAdministrationController,
  getSurveyAdministrationResponsesController,
  surveyAdministrationCreateController,
  surveyAdministrationDeleteController,
  surveyAdministrationEditController,
  surveyAdministrationListController,
} from '../controller/hrms/surveyAdministrationController'
import {
  surveyAssignedQuestionAddController,
  surveyAssignedQuestionCompulsoryController,
  surveyAssignedQuestionCopyController,
  surveyAssignedQuestionListController,
  surveyAssignedQuestionOrderController,
  surveyAssignedQuestionRemoveController,
} from '../controller/hrms/surveyAssignedQuestionController'
import {
  getMySurveyController,
  mySurveyListController,
  saveMySurveyAnswersController,
} from '../controller/hrms/mySurveyController'
import {
  employeeContractBulkTemplateController,
  employeeContractExtendController,
  employeeContractExtendTemplateController,
  employeeContractBulkUploadController,
} from '../controller/hrms/employeeContractController'
import {
  myRedeploymentCancelController,
  myRedeploymentCreateController,
  myRedeploymentsController,
  redeploymentBulkTemplateController,
  redeploymentCancelController,
  redeploymentDecisionController,
  redeploymentGetController,
  redeploymentListController,
  redeploymentOptionsController,
  redeploymentBulkUploadController,
  redeploymentSettingsGetController,
  redeploymentSettingsSaveController,
} from '../controller/hrms/redeploymentController'
import {
  contractRequestCancelController,
  contractRequestCreateController,
  contractRequestDecisionController,
  contractRequestGetController,
  contractRequestListController,
  contractRequestSettingsGetController,
  contractRequestSettingsSaveController,
} from '../controller/hrms/contractRequestController'
import { contractRequestCreateSchema, contractRequestDecisionSchema, contractRequestSettingsSchema } from '../validation/hrms/contractRequestSchema'
import {
  companyDocumentDeleteController,
  companyDocumentRenameController,
  companyDocumentUploadController,
  companyDocumentAcknowledgeController,
  companyDocumentAcknowledgementsController,
  companyDocumentsReviewDueController,
  companyDocumentRemindersRunController,
  companyFolderCreateController,
  companyFolderDeleteController,
  companyFolderEditController,
  companyFoldersController,
} from '../controller/hrms/companyDocumentController'
import { companyDocumentRenameSchema, companyFolderSchema } from '../validation/hrms/companyDocumentSchema'
import * as tm from '../controller/hrms/timeManagementController'
import * as assets from '../controller/hrms/assetController'
import { assetCategorySchema, assetIssueSchema, assetReturnSchema, assetSchema } from '../validation/hrms/assetSchema'
import { attendanceSchema, rosterSchema, shiftSchema, timeRequestDecisionSchema, timeRequestSchema } from '../validation/hrms/timeManagementSchema'
import { myRedeploymentCreateSchema, redeploymentDecisionSchema, redeploymentSettingsSchema } from '../validation/hrms/redeploymentSchema'
import {
  promotionBulkTemplateController,
  promotionBulkUploadController,
  promotionCancelController,
  promotionCreateController,
  promotionDecisionController,
  promotionEmployeeController,
  promotionGetController,
  promotionLetterController,
  promotionMyLetterController,
  promotionListController,
  promotionMastersController,
  promotionMineController,
  promotionOverviewController,
  promotionSettingsGetController,
  promotionSettingsSaveController,
} from '../controller/hrms/promotionController'
import { promotionCreateSchema, promotionDecisionSchema, promotionSettingsSchema } from '../validation/hrms/promotionSchema'
import {
  approvalOverviewController,
  routingRuleCreateController,
  routingRuleDeleteController,
  routingRuleEditController,
  routingRuleListController,
  routingRuleTestController,
} from '../controller/hrms/approvalRoutingController'
import { routingRuleListSchema, routingRuleSchema, routingRuleTestSchema } from '../validation/hrms/approvalRoutingSchema'
import { bulkUploadFile } from '@/application/utils/middlewares/bulkUploadMiddleware'
import { announcementSchema } from '../validation/hrms/announcementSchema'
import {
  announcementCreateController,
  announcementEditController,
  announcementListController,
  getannouncementController,
} from '../controller/hrms/announcementController'

import upload from '@/application/utils/middlewares/multerMiddleware'
import {
  documentSettingActiveListController,
  documentSettingCreateController,
  documentSettingDeleteController,
  documentSettingEditController,
  documentSettingGetController,
  documentSettingListController,
  contractTypeCreateController,
  contractTypeDeleteController,
  contractTypeEditController,
  contractTypeGetController,
  contractTypeListController,
  expiryReminderCreateController,
  expiryReminderDeleteController,
  expiryReminderEditController,
  expiryReminderGetController,
  expiryReminderTestController,
  expiryReminderRunController,
  expiryReminderListController,
} from '@/interface/controller/hrms/employeeSettingsController'
import {
  documentSettingCreateSchema,
  documentSettingEditSchema,
  contractTypeCreateSchema,
  contractTypeEditSchema,
  contractTypeListSchema,
  expiryReminderCreateSchema,
  expiryReminderEditSchema,
  expiryReminderListSchema,
  expiryReminderTestSchema,
  expiryReminderRunSchema,
} from '@/interface/validation/hrms/employeeProfileSchema'
import {
  myRequisitionCreateSchema,
  myRequisitionListSchema,
  myRequisitionPoliciesSchema,
  myRequisitionRecallSchema,
  requisitionCommentSchema,
  requisitionDashboardSchema,
  requisitionDecisionSchema,
  requisitionIdSchema,
  requisitionPaymentSchema,
  requisitionPolicyCreateSchema,
  requisitionPolicyEditSchema,
  requisitionPolicyListSchema,
  requisitionRequestListSchema,
  requisitionTransactionListSchema,
} from '../validation/hrms/requisitionSchema'
import {
  getRequisitionPolicyController,
  getRequisitionRequestController,
  myRequisitionCancelController,
  myRequisitionConfirmReceiptController,
  myRequisitionCreateController,
  myRequisitionListController,
  myRequisitionPoliciesController,
  myRequisitionRecallController,
  requisitionCommentAddController,
  requisitionCommentListController,
  requisitionDashboardController,
  requisitionDecisionController,
  requisitionLookupsController,
  requisitionPaymentController,
  requisitionPolicyCreateController,
  requisitionPolicyDeleteController,
  requisitionPolicyEditController,
  requisitionPolicyListController,
  requisitionRecallDecisionController,
  requisitionRequestListController,
  requisitionTransactionListController,
} from '../controller/hrms/requisitionController'
import {
  employeeAddressCreateSchema,
  employeeAddressEditSchema,
  employeeCertificationCreateSchema,
  employeeCertificationEditSchema,
  employeeDetailsSchema,
  employeeDocumentEditSchema,
  employeeDocumentListSchema,
  employeeDocumentUploadSchema,
  employeeDocumentVerificationSchema,
  employeeEducationCreateSchema,
  employeeEducationEditSchema,
  employeeExperienceCreateSchema,
  employeeExperienceEditSchema,
  employeeFamilyCreateSchema,
  employeeFamilyEditSchema,
  employeeFamilyListSchema,
  employeeParamSchema,
  employeePhoneVerificationSchema,
  employeeProfileUpdateSchema,
  employeeExtraGetSchema,
  employeeGroupListSchema,
  hrisDashboardSchema,
  employeeGroupCreateSchema,
  employeeGroupEditSchema,
  hrisContractListSchema,
  hrisContractGetSchema,
  hrisContractCreateSchema,
  hrisContractEditSchema,
  hrisSupervisorsSchema,
  hrisEmploymentStartSchema,
  employeeExtraSaveSchema,
  employeeRecordParamsSchema,
  employeeDirectoryListSchema,
  employeeDirectoryExportSchema,
  employeeBulkUploadSchema,
  auditLogListSchema,
  workDayListSchema,
  workDaySaveSchema,
  auditLogExportSchema,
} from '../validation/hrms/employeeProfileSchema'
import {
  workDayListController,
  workDaySaveController,
} from '../controller/hrms/workDayController'
import {
  auditLogActionsController,
  auditLogExportController,
  auditLogListController,
} from '../controller/hrms/auditLogController'
import {
  employeeBulkTemplateController,
  employeeBulkUploadController,
  employeeCreateBulkTemplateController,
  employeeCreateBulkUploadController,
  employeeDirectoryExportController,
  employeeDirectoryListController,
} from '../controller/hrms/employeeDirectoryController'
import {
  employeeGroupCreateController,
  hrisDashboardController,
  employeeGroupDeleteController,
  employeeGroupEditController,
  employeeGroupGetController,
  employeeGroupListController,
  hrisContractCreateController,
  hrisContractDeleteController,
  hrisContractEditController,
  hrisContractGetController,
  hrisContractListController,
  hrisEmploymentStartController,
  hrisSupervisorsSaveController,
} from '../controller/hrms/hrisController'
import {
  employeePhoneVerifyController,
  employeeExtraGetController,
  employeeExtraSaveController,
  employeeProfileUpdateController,
  getEmployeeDetailsController,
} from '../controller/hrms/employeeProfileController'
import {
  employeeAddressCreateController,
  employeeAddressDeleteController,
  employeeAddressEditController,
  employeeAddressListController,
  employeeCertificationCreateController,
  employeeCertificationDeleteController,
  employeeCertificationEditController,
  employeeCertificationListController,
  employeeEducationCreateController,
  employeeEducationDeleteController,
  employeeEducationEditController,
  employeeEducationListController,
  employeeExperienceCreateController,
  employeeExperienceDeleteController,
  employeeExperienceEditController,
  employeeExperienceListController,
  employeeFamilyCreateController,
  employeeFamilyDeleteController,
  employeeFamilyEditController,
  employeeFamilyListController,
  getEmployeeAddressController,
  getEmployeeCertificationController,
  getEmployeeEducationController,
  getEmployeeExperienceController,
  getEmployeeFamilyController,
} from '../controller/hrms/employeeRecordController'
import {
  employeeDocumentDeleteController,
  employeeDocumentEditController,
  employeeDocumentListController,
  employeeDocumentUploadController,
  employeeDocumentVerifyController,
} from '../controller/hrms/employeeDocumentController'

import { hrmsLeaveRoute } from './hrmsLeaveRoute'
import { hrmsExitRoute } from './hrmsExitRoute'
import { onboardingRoute } from './onboardingRoute'
import { inventoryRoute } from './inventoryRoute'
import { loanRoute } from './loanRoute'
import { myTrainingRoute, trainingRoute } from './trainingRoute'
import { myLoanRoute } from './myLoanRoute'
import { workspaceRoute } from './workspaceRoute'
import { myWhistleblowingRoute, whistleblowingRoute } from './whistleblowingRoute'
import * as ll from '../controller/hrms/lettersLookupController'
import { departmentHodList, departmentHodSet, runApprovalReminders, runCelebrationNotifications, runLeaveAccrualRollover, runLeaveNotifications } from '../controller/hrms/hrmsJobsController'

const routes = Router()

// Disciplinary Management and its Self Service side
routes.use('/disciplinary', disciplinaryRoute)

// Competency and its Self Service side
routes.use('/competency', competencyRoute)
routes.use('/performance', performanceRoute)
routes.use('/reports-analytics', reportsAnalyticsRoute)

// HRMS Roles (master)
routes.post(
  '/roles',
  requireSystemControl,
  validation(hrmsRoleCreateSchema),
  hrmsRoleCreateController,
)
routes.get('/roles', requireSystemControl, hrmsRoleListController)
routes.get('/roles/active', requireSystemControl, hrmsRoleActiveListController)
routes.get('/roles/:id', requireSystemControl, getHrmsRoleController)
routes.put('/roles/:id', requireSystemControl, validation(hrmsRoleEditSchema), hrmsRoleEditController)
routes.delete('/roles/:id', requireSystemControl, hrmsRoleDeleteController)

// Assign Admin HRMS Access
routes.post(
  '/admin-access',
  requireSystemControl,
  validation(assignAdminHrmsAccessCreateSchema),
  assignAdminHrmsAccessCreateController,
)
routes.get('/admin-access', requireSystemControl, assignAdminHrmsAccessListController)
routes.get(
  '/admin-access/employee/:employee_id',
  requireSystemControl,
  assignAdminHrmsAccessByEmployeeController,
)
// System Control > Admins: all roles of an admin per company
routes.get('/admin-access/admins', requireSystemControl, hrmsAdminListController)
routes.get('/admin-access/admins/:employee_id', requireSystemControl, hrmsAdminDetailController)
routes.put(
  '/admin-access/admins/:employee_id',
  requireSystemControl,
  validation(hrmsAdminSaveSchema),
  hrmsAdminSaveController,
)
// Export Admin List: the report is e-mailed to the requester
routes.post('/admin-access/admins/export', requireSystemControl, hrmsAdminExportController)
// Copy permission: copy this admin's roles to other employees
routes.post(
  '/admin-access/admins/:employee_id/copy',
  requireSystemControl,
  validation(hrmsAdminCopySchema),
  hrmsAdminCopyController,
)
routes.delete('/admin-access/admins/:employee_id', requireSystemControl, hrmsAdminDeleteController)
routes.get('/admin-access/:id', requireSystemControl, getAssignAdminHrmsAccessController)
routes.put(
  '/admin-access/:id',
  requireSystemControl,
  validation(assignAdminHrmsAccessEditSchema),
  assignAdminHrmsAccessEditController,
)
routes.delete('/admin-access/:id', requireSystemControl, assignAdminHrmsAccessDeleteController)

// Workflows (master)
routes.post(
  '/workflows',
  requireSystemControl,
  validation(workflowCreateSchema),
  workflowCreateController,
)
// Workflow routing rules (dynamic workflow per request); declared before /workflows/:id
routes.get('/workflows/approval-requests', hr, approvalOverviewController)
routes.get('/workflows/routing-rules', validation(routingRuleListSchema), routingRuleListController)
routes.post('/workflows/routing-rules', requireSystemControl, validation(routingRuleSchema), routingRuleCreateController)
routes.post('/workflows/routing-rules/test', requireSystemControl, validation(routingRuleTestSchema), routingRuleTestController)
routes.put('/workflows/routing-rules/:id', requireSystemControl, validation(routingRuleSchema), routingRuleEditController)
routes.delete('/workflows/routing-rules/:id', requireSystemControl, routingRuleDeleteController)
routes.get('/workflows', scopeIfHrAdmin, workflowListController)
routes.get('/workflows/active', scopeIfHrAdmin, workflowActiveListController)
routes.get('/workflows/:id', scopeIfHrAdmin, getWorkflowController)
routes.put(
  '/workflows/:id',
  requireSystemControl,
  validation(workflowEditSchema),
  workflowEditController,
)
routes.delete('/workflows/:id', requireSystemControl, workflowDeleteController)

// Survey Question Categories (master)
routes.post(
  '/survey-categories',
  hr,
  validation(surveyQuestionCategoryCreateSchema),
  surveyQuestionCategoryCreateController,
)
routes.get('/survey-categories', hr, surveyQuestionCategoryListController)
routes.get(
  '/survey-categories/active',
  hr,
  surveyQuestionCategoryActiveListController,
)
routes.get('/survey-categories/:id', hr, getSurveyQuestionCategoryController)
routes.put(
  '/survey-categories/:id',
  hr,
  validation(surveyQuestionCategoryEditSchema),
  surveyQuestionCategoryEditController,
)
routes.delete('/survey-categories/:id', hr, surveyQuestionCategoryDeleteController)

// Survey Questions Library (master)
routes.post(
  '/survey-questions',
  hr,
  validation(surveyQuestionCreateSchema),
  surveyQuestionCreateController,
)
routes.get('/survey-questions', hr, surveyQuestionListController)
routes.get('/survey-questions/active', hr, surveyQuestionActiveListController)
routes.get('/survey-questions/:id', hr, getSurveyQuestionController)
routes.put(
  '/survey-questions/:id',
  hr,
  validation(surveyQuestionEditSchema),
  surveyQuestionEditController,
)
routes.delete('/survey-questions/:id', hr, surveyQuestionDeleteController)

// Surveys
routes.post('/surveys', hr, validation(surveyCreateSchema), surveyCreateController)
routes.get('/surveys', hr, surveyListController)
routes.get('/surveys/:id', hr, getSurveyController)
routes.put('/surveys/:id', hr, validation(surveyEditSchema), surveyEditController)
routes.delete('/surveys/:id', hr, surveyDeleteController)

// Survey Administrations (participants, duration, anonymity) and their responses
routes.get('/surveys/:id/administrations', hr, surveyAdministrationListController)
routes.post(
  '/surveys/:id/administrations',
  hr,
  validation(surveyAdministrationCreateSchema),
  surveyAdministrationCreateController,
)
routes.get(
  '/surveys/:id/administrations/:administration_id',
  hr,
  getSurveyAdministrationController,
)
routes.put(
  '/surveys/:id/administrations/:administration_id',
  hr,
  validation(surveyAdministrationEditSchema),
  surveyAdministrationEditController,
)
routes.delete(
  '/surveys/:id/administrations/:administration_id',
  hr,
  surveyAdministrationDeleteController,
)
routes.get(
  '/surveys/:id/administrations/:administration_id/responses',
  hr,
  getSurveyAdministrationResponsesController,
)

// Survey Questions & Question Order
routes.get('/surveys/:id/questions', hr, surveyAssignedQuestionListController)
routes.post(
  '/surveys/:id/questions',
  hr,
  validation(surveyAssignedQuestionAddSchema),
  surveyAssignedQuestionAddController,
)
routes.post(
  '/surveys/:id/questions/copy',
  hr,
  validation(surveyAssignedQuestionCopySchema),
  surveyAssignedQuestionCopyController,
)
routes.put(
  '/surveys/:id/questions/order',
  hr,
  validation(surveyAssignedQuestionOrderSchema),
  surveyAssignedQuestionOrderController,
)
routes.put(
  '/surveys/:id/questions/:question_id',
  hr,
  validation(surveyAssignedQuestionCompulsorySchema),
  surveyAssignedQuestionCompulsoryController,
)
routes.delete(
  '/surveys/:id/questions/:question_id',
  hr,
  surveyAssignedQuestionRemoveController,
)

// My Surveys (employee side, :id = administration id: list, questions & responses, answer)
routes.get('/my-surveys', mySurveyListController)
routes.get('/my-surveys/:id', getMySurveyController)
routes.put(
  '/my-surveys/:id/answers',
  validation(mySurveyAnswersSchema),
  saveMySurveyAnswersController,
)

// Employee Contract Plan (bulk update of contract type & contract period)
routes.get(
  '/employee-contracts/bulk-upload/template',
  hr,
  employeeContractBulkTemplateController,
)
routes.post(
  '/employee-contracts/bulk-upload',
  hr,
  bulkUploadFile(),
  employeeContractBulkUploadController,
)

// Bulk extend employee contracts
routes.get('/employee-contracts/bulk-extend/template', hr, employeeContractExtendTemplateController)
routes.post('/employee-contracts/bulk-extend', hr, bulkUploadFile(), employeeContractExtendController)

// HRIS: redeployment settings and bulk redeployment
routes.get('/hris/redeployment/settings', hr, redeploymentSettingsGetController)
routes.put('/hris/redeployment/settings', hr, validation(redeploymentSettingsSchema), redeploymentSettingsSaveController)
routes.get('/hris/redeployment/bulk-upload/template', hr, redeploymentBulkTemplateController)
// Self Service: the signed-in employee's own redeployment requests (own data only)
routes.get('/hris/redeployment/options', redeploymentOptionsController)
routes.get('/hris/redeployment/my', myRedeploymentsController)
routes.post('/hris/redeployment/my', validation(myRedeploymentCreateSchema), myRedeploymentCreateController)
routes.put('/hris/redeployment/my/:id/cancel', myRedeploymentCancelController)
// HRIS > Redeployment History/Requests (HR only)
routes.get('/hris/redeployment/requests', hr, redeploymentListController)
routes.get('/hris/redeployment/requests/:id', hr, redeploymentGetController)
routes.post('/hris/redeployment/requests/:id/decision', hr, validation(redeploymentDecisionSchema), redeploymentDecisionController)
routes.put('/hris/redeployment/requests/:id/cancel', hr, redeploymentCancelController)
routes.post('/hris/redeployment/bulk-upload', hr, bulkUploadFile(), redeploymentBulkUploadController)

// Promotions & Salary Reviews (admin side; /mine is the employee's own list; the approval engine checks who may decide)
routes.get('/promotions/mine', promotionMineController)
routes.get('/promotions/mine/:id/letter', promotionMyLetterController)
routes.get('/promotions/overview', hr, promotionOverviewController)
routes.get('/promotions/masters', hr, promotionMastersController)
routes.get('/promotions/settings', hr, promotionSettingsGetController)
routes.put('/promotions/settings', hr, validation(promotionSettingsSchema), promotionSettingsSaveController)
routes.get('/promotions/bulk-upload/template', hr, promotionBulkTemplateController)
routes.post('/promotions/bulk-upload', hr, bulkUploadFile(), promotionBulkUploadController)
routes.get('/promotions/employee/:employee_id', hr, promotionEmployeeController)
routes.get('/promotions', hr, promotionListController)
routes.post('/promotions', hr, validation(promotionCreateSchema), promotionCreateController)
routes.get('/promotions/:id', hr, promotionGetController)
routes.get('/promotions/:id/letter', hr, promotionLetterController)
routes.post('/promotions/:id/decision', validation(promotionDecisionSchema), promotionDecisionController)
routes.post('/promotions/:id/cancel', hr, promotionCancelController)

// HRIS: employee groups
routes.get('/employee-groups', hr, validation(employeeGroupListSchema), employeeGroupListController)
routes.post('/employee-groups', hr, validation(employeeGroupCreateSchema), employeeGroupCreateController)
routes.get('/employee-groups/:id', hr, employeeGroupGetController)
routes.put('/employee-groups/:id', hr, validation(employeeGroupEditSchema), employeeGroupEditController)
routes.delete('/employee-groups/:id', hr, employeeGroupDeleteController)

// Self Service > Company > Documents: everybody reads, HRMS admins manage
routes.get('/company-documents/folders', companyFoldersController)
routes.post('/company-documents/folders', hr, validation(companyFolderSchema), companyFolderCreateController)
routes.put('/company-documents/folders/:id', hr, validation(companyFolderSchema), companyFolderEditController)
routes.delete('/company-documents/folders/:id', hr, companyFolderDeleteController)
routes.post('/company-documents/folders/:id/documents', hr, upload.single('file'), companyDocumentUploadController)
routes.get('/company-documents/review-due', hr, companyDocumentsReviewDueController)
routes.post('/company-documents/run-reminders', hr, companyDocumentRemindersRunController)
routes.post('/company-documents/documents/:id/acknowledge', companyDocumentAcknowledgeController)
routes.get('/company-documents/documents/:id/acknowledgements', hr, companyDocumentAcknowledgementsController)
routes.put('/company-documents/documents/:id', hr, validation(companyDocumentRenameSchema), companyDocumentRenameController)
routes.delete('/company-documents/documents/:id', hr, companyDocumentDeleteController)

// Time Management. Self Service reads and writes the signed-in employee's own data, HR runs shifts, roster and attendance
routes.get('/time/my/today', tm.myToday)
routes.get('/time/my/attendance', tm.myAttendance)
routes.get('/time/my/shifts', tm.myShifts)
routes.post('/time/my/clock-in', tm.clockIn)
routes.post('/time/my/clock-out', tm.clockOut)
routes.get('/time/my/requests', tm.myRequests)
routes.post('/time/my/requests', validation(timeRequestSchema), tm.requestCreate)
routes.put('/time/my/requests/:id/withdraw', tm.requestWithdraw)
routes.get('/time/team/requests', tm.teamRequests)
routes.put('/time/team/requests/:id', validation(timeRequestDecisionSchema), tm.teamRequestDecision)
routes.get('/time/shifts', hr, tm.shiftList)
routes.post('/time/shifts', hr, validation(shiftSchema), tm.shiftCreate)
routes.put('/time/shifts/:id', hr, validation(shiftSchema), tm.shiftEdit)
routes.delete('/time/shifts/:id', hr, tm.shiftDelete)
routes.get('/time/summary', hr, tm.timeSummary)
routes.get('/time/roster', hr, tm.rosterList)
routes.put('/time/roster', hr, validation(rosterSchema), tm.rosterAssign)
routes.post('/time/roster/clear', hr, validation(rosterSchema), tm.rosterClear)
routes.get('/time/attendance', hr, tm.attendanceList)
routes.put('/time/attendance', hr, validation(attendanceSchema), tm.attendanceSave)
routes.get('/time/reports/summary', hr, tm.attendanceSummaryReport)
routes.get('/time/reports/trend', hr, tm.attendanceTrendReport)

// Reports and Analytics: HR standard reports

// Asset Management: HR keeps the register and issues assets; an employee reads what they hold
routes.get('/assets/my', assets.myAssets)
routes.get('/assets/summary', hr, assets.assetSummary)
routes.get('/assets/categories', hr, assets.categoryList)
routes.post('/assets/categories', hr, validation(assetCategorySchema), assets.categoryCreate)
routes.put('/assets/categories/:id', hr, validation(assetCategorySchema), assets.categoryEdit)
routes.delete('/assets/categories/:id', hr, assets.categoryDelete)
routes.get('/assets/employee/:employee_id', hr, assets.employeeAssets)
routes.get('/assets', hr, assets.assetList)
routes.post('/assets', hr, validation(assetSchema), assets.assetCreate)
routes.get('/assets/:id/history', hr, assets.assetHistory)
routes.post('/assets/:id/issue', hr, validation(assetIssueSchema), assets.assetIssue)
routes.post('/assets/:id/return', hr, validation(assetReturnSchema), assets.assetReturn)
routes.put('/assets/:id', hr, validation(assetSchema), assets.assetEdit)
routes.delete('/assets/:id', hr, assets.assetDelete)

// HRIS: contract update and extension requests
routes.get('/employee-contracts/requests/settings', hr, contractRequestSettingsGetController)
routes.put('/employee-contracts/requests/settings', hr, validation(contractRequestSettingsSchema), contractRequestSettingsSaveController)
routes.get('/employee-contracts/requests', hr, contractRequestListController)
routes.post('/employee-contracts/requests', hr, validation(contractRequestCreateSchema), contractRequestCreateController)
routes.get('/employee-contracts/requests/:id', hr, contractRequestGetController)
routes.post('/employee-contracts/requests/:id/decision', hr, validation(contractRequestDecisionSchema), contractRequestDecisionController)
routes.put('/employee-contracts/requests/:id/cancel', hr, contractRequestCancelController)

// HRIS: contract listing and contract form
routes.get('/employee-contracts', hr, validation(hrisContractListSchema), hrisContractListController)
routes.post('/employee-contracts', hr, validation(hrisContractCreateSchema), hrisContractCreateController)
routes.get('/employee-contracts/employee/:employee_id', hr, validation(hrisContractGetSchema), hrisContractGetController)
routes.put('/employee-contracts/employee/:employee_id/supervisors', hr, validation(hrisSupervisorsSchema), hrisSupervisorsSaveController)
routes.put('/employee-contracts/employee/:employee_id/employment-start', hr, validation(hrisEmploymentStartSchema), hrisEmploymentStartController)
routes.put('/employee-contracts/:id', hr, validation(hrisContractEditSchema), hrisContractEditController)
routes.delete('/employee-contracts/:id', hr, hrisContractDeleteController)

// Announcements (list returns the logged-in employee's announcements)
routes.get('/announcements', announcementListController)
routes.post(
  '/announcements',
  hr,
  validation(announcementSchema),
  announcementCreateController,
)
routes.get('/announcements/:id', getannouncementController)
routes.put(
  '/announcements/:id',
  hr,
  validation(announcementSchema),
  announcementEditController,
)

// Employee module (B102): document types master. Also HRIS > Employee Settings > Documents: the type plus its settings
// (description, copies required, accepted formats, expiry and an optional template file sent as multipart "template").
routes.get('/employee-document-types', scopeByViewer, documentSettingListController)
routes.post(
  '/employee-document-types',
  hr,
  upload.single('template'),
  validation(documentSettingCreateSchema),
  documentSettingCreateController,
)
routes.get('/employee-document-types/active', scopeByViewer, documentSettingActiveListController)
routes.get('/employee-document-types/:id', scopeByViewer, documentSettingGetController)
routes.put(
  '/employee-document-types/:id',
  hr,
  upload.single('template'),
  validation(documentSettingEditSchema),
  documentSettingEditController,
)
routes.delete('/employee-document-types/:id', hr, documentSettingDeleteController)

// HRIS > Employee Settings > Contract Types (HR only for changes)
routes.get('/contract-types', validation(contractTypeListSchema), contractTypeListController)
routes.post('/contract-types', hr, validation(contractTypeCreateSchema), contractTypeCreateController)
routes.get('/contract-types/:id', contractTypeGetController)
routes.put('/contract-types/:id', hr, validation(contractTypeEditSchema), contractTypeEditController)
routes.delete('/contract-types/:id', hr, contractTypeDeleteController)

// HRIS > Employee Settings > Expiry Reminders (HR only)
routes.get('/expiry-reminders', hr, validation(expiryReminderListSchema), expiryReminderListController)
routes.post('/expiry-reminders', hr, validation(expiryReminderCreateSchema), expiryReminderCreateController)
routes.post('/expiry-reminders/run', hr, validation(expiryReminderRunSchema), expiryReminderRunController)
routes.get('/expiry-reminders/:id', hr, expiryReminderGetController)
routes.post('/expiry-reminders/:id/test', hr, validation(expiryReminderTestSchema), expiryReminderTestController)
routes.put('/expiry-reminders/:id', hr, validation(expiryReminderEditSchema), expiryReminderEditController)
routes.delete('/expiry-reminders/:id', hr, expiryReminderDeleteController)

// HRIS dashboard analytics (HR only)
routes.get('/hris/dashboard', hr, validation(hrisDashboardSchema), hrisDashboardController)

// Employee module (B102): HRIS directory, report export and bulk upload of employee information (HR only)
routes.get(
  '/employees',
  hr,
  validation(employeeDirectoryListSchema),
  employeeDirectoryListController,
)
routes.get(
  '/employees/export',
  hr,
  validation(employeeDirectoryExportSchema),
  employeeDirectoryExportController,
)
routes.get(
  '/employees/bulk-upload/template',
  hr,
  employeeBulkTemplateController,
)
routes.post(
  '/employees/bulk-upload',
  hr,
  bulkUploadFile(),
  validation(employeeBulkUploadSchema),
  employeeBulkUploadController,
)
routes.get(
  '/employees/bulk-add/template',
  hr,
  employeeCreateBulkTemplateController,
)
routes.post(
  '/employees/bulk-add',
  hr,
  bulkUploadFile(),
  validation(employeeBulkUploadSchema),
  employeeCreateBulkUploadController,
)

// HRIS > Department Schedules > Work Days Settings (HR only)
routes.get(
  '/work-days',
  hr,
  validation(workDayListSchema),
  workDayListController,
)
routes.put(
  '/work-days',
  hr,
  validation(workDaySaveSchema),
  workDaySaveController,
)

// HRIS > Audit trail (HR only)
routes.get(
  '/audit-logs',
  hr,
  validation(auditLogListSchema),
  auditLogListController,
)
routes.get(
  '/audit-logs/export',
  hr,
  validation(auditLogExportSchema),
  auditLogExportController,
)
routes.get('/audit-logs/actions', hr, auditLogActionsController)

// Employee module (B102): details admin view, profile tab and phone verification
routes.get(
  '/employees/:employee_id/details',
  hrOrSelf,
  validation(employeeDetailsSchema),
  getEmployeeDetailsController,
)
routes.put(
  '/employees/:employee_id/profile',
  hrOrSelf,
  requireHrForProfileHrFields,
  validation(employeeProfileUpdateSchema),
  employeeProfileUpdateController,
)
routes.get(
  '/employees/:employee_id/extras',
  hrOrSelf,
  validation(employeeExtraGetSchema),
  employeeExtraGetController,
)
routes.put(
  '/employees/:employee_id/extras',
  hrOrSelf,
  requireHrForExtraHrFields,
  validation(employeeExtraSaveSchema),
  employeeExtraSaveController,
)
routes.post(
  '/employees/:employee_id/phone-verification',
  hr,
  validation(employeePhoneVerificationSchema),
  employeePhoneVerifyController,
)

// Employee module (B102): addresses
routes.get(
  '/employees/:employee_id/addresses',
  hrOrSelf,
  validation(employeeParamSchema),
  employeeAddressListController,
)
routes.post(
  '/employees/:employee_id/addresses',
  hrOrSelf,
  validation(employeeAddressCreateSchema),
  employeeAddressCreateController,
)
routes.get(
  '/employees/:employee_id/addresses/:id',
  hrOrSelf,
  validation(employeeRecordParamsSchema),
  getEmployeeAddressController,
)
routes.put(
  '/employees/:employee_id/addresses/:id',
  hrOrSelf,
  validation(employeeAddressEditSchema),
  employeeAddressEditController,
)
routes.delete(
  '/employees/:employee_id/addresses/:id',
  hrOrSelf,
  validation(employeeRecordParamsSchema),
  employeeAddressDeleteController,
)

// Employee module (B102): dependants, family and next of kin
routes.get(
  '/employees/:employee_id/family',
  hrOrSelf,
  validation(employeeFamilyListSchema),
  employeeFamilyListController,
)
routes.post(
  '/employees/:employee_id/family',
  hrOrSelf,
  validation(employeeFamilyCreateSchema),
  employeeFamilyCreateController,
)
routes.get(
  '/employees/:employee_id/family/:id',
  hrOrSelf,
  validation(employeeRecordParamsSchema),
  getEmployeeFamilyController,
)
routes.put(
  '/employees/:employee_id/family/:id',
  hrOrSelf,
  validation(employeeFamilyEditSchema),
  employeeFamilyEditController,
)
routes.delete(
  '/employees/:employee_id/family/:id',
  hrOrSelf,
  validation(employeeRecordParamsSchema),
  employeeFamilyDeleteController,
)

// Employee module (B102): CV details - education and experience
routes.get(
  '/employees/:employee_id/education',
  hrOrSelf,
  validation(employeeParamSchema),
  employeeEducationListController,
)
routes.post(
  '/employees/:employee_id/education',
  hrOrSelf,
  validation(employeeEducationCreateSchema),
  employeeEducationCreateController,
)
routes.get(
  '/employees/:employee_id/education/:id',
  hrOrSelf,
  validation(employeeRecordParamsSchema),
  getEmployeeEducationController,
)
routes.put(
  '/employees/:employee_id/education/:id',
  hrOrSelf,
  validation(employeeEducationEditSchema),
  employeeEducationEditController,
)
routes.delete(
  '/employees/:employee_id/education/:id',
  hrOrSelf,
  validation(employeeRecordParamsSchema),
  employeeEducationDeleteController,
)
routes.get(
  '/employees/:employee_id/experience',
  hrOrSelf,
  validation(employeeParamSchema),
  employeeExperienceListController,
)
routes.post(
  '/employees/:employee_id/experience',
  hrOrSelf,
  validation(employeeExperienceCreateSchema),
  employeeExperienceCreateController,
)
routes.get(
  '/employees/:employee_id/experience/:id',
  hrOrSelf,
  validation(employeeRecordParamsSchema),
  getEmployeeExperienceController,
)
routes.put(
  '/employees/:employee_id/experience/:id',
  hrOrSelf,
  validation(employeeExperienceEditSchema),
  employeeExperienceEditController,
)
routes.delete(
  '/employees/:employee_id/experience/:id',
  hrOrSelf,
  validation(employeeRecordParamsSchema),
  employeeExperienceDeleteController,
)

// Employee module (B102): certifications and trainings
routes.get(
  '/employees/:employee_id/certifications',
  hrOrSelf,
  validation(employeeParamSchema),
  employeeCertificationListController,
)
routes.post(
  '/employees/:employee_id/certifications',
  hrOrSelf,
  validation(employeeCertificationCreateSchema),
  employeeCertificationCreateController,
)
routes.get(
  '/employees/:employee_id/certifications/:id',
  hrOrSelf,
  validation(employeeRecordParamsSchema),
  getEmployeeCertificationController,
)
routes.put(
  '/employees/:employee_id/certifications/:id',
  hrOrSelf,
  validation(employeeCertificationEditSchema),
  employeeCertificationEditController,
)
routes.delete(
  '/employees/:employee_id/certifications/:id',
  hrOrSelf,
  validation(employeeRecordParamsSchema),
  employeeCertificationDeleteController,
)

// Employee module (B102): typed document uploads and verification
routes.get(
  '/employees/:employee_id/documents',
  hrOrSelf,
  validation(employeeDocumentListSchema),
  employeeDocumentListController,
)
routes.post(
  '/employees/:employee_id/documents',
  hrOrSelf,
  upload.single('file'),
  validation(employeeDocumentUploadSchema),
  employeeDocumentUploadController,
)
routes.put(
  '/employees/:employee_id/documents/:id',
  hrOrSelf,
  validation(employeeDocumentEditSchema),
  employeeDocumentEditController,
)
routes.delete(
  '/employees/:employee_id/documents/:id',
  hrOrSelf,
  validation(employeeRecordParamsSchema),
  employeeDocumentDeleteController,
)
routes.put(
  '/employees/:employee_id/documents/:id/verification',
  hr,
  validation(employeeDocumentVerificationSchema),
  employeeDocumentVerifyController,
)

// Requisition Management: expense, overtime and service policies (admin)
routes.get('/requisition/lookups', requisitionLookupsController)
routes.get(
  '/requisition/dashboard',
  validation(requisitionDashboardSchema),
  requisitionDashboardController,
)
routes.get(
  '/requisition/policies',
  hr,
  validation(requisitionPolicyListSchema),
  requisitionPolicyListController,
)
routes.post(
  '/requisition/policies',
  hr,
  validation(requisitionPolicyCreateSchema),
  requisitionPolicyCreateController,
)
routes.get(
  '/requisition/policies/:id',
  hr,
  validation(requisitionIdSchema),
  getRequisitionPolicyController,
)
routes.put(
  '/requisition/policies/:id',
  hr,
  validation(requisitionPolicyEditSchema),
  requisitionPolicyEditController,
)
routes.delete(
  '/requisition/policies/:id',
  hr,
  validation(requisitionIdSchema),
  requisitionPolicyDeleteController,
)

// Requisition Management: requests, approvals, comments and payments
routes.get(
  '/requisition/requests',
  validation(requisitionRequestListSchema),
  requisitionRequestListController,
)
routes.get(
  '/requisition/requests/:id',
  validation(requisitionIdSchema),
  getRequisitionRequestController,
)
routes.post(
  '/requisition/requests/:id/decision',
  validation(requisitionDecisionSchema),
  requisitionDecisionController,
)
routes.post(
  '/requisition/requests/:id/recall-decision',
  validation(requisitionDecisionSchema),
  requisitionRecallDecisionController,
)
routes.get(
  '/requisition/requests/:id/comments',
  validation(requisitionIdSchema),
  requisitionCommentListController,
)
routes.post(
  '/requisition/requests/:id/comments',
  validation(requisitionCommentSchema),
  requisitionCommentAddController,
)
routes.post(
  '/requisition/requests/:id/payment',
  validation(requisitionPaymentSchema),
  requisitionPaymentController,
)
routes.get(
  '/requisition/transactions',
  validation(requisitionTransactionListSchema),
  requisitionTransactionListController,
)

// Requisition Management: employee side (logged-in employee)
routes.get(
  '/requisition/my/policies',
  validation(myRequisitionPoliciesSchema),
  myRequisitionPoliciesController,
)
routes.get(
  '/requisition/my/requests',
  validation(myRequisitionListSchema),
  myRequisitionListController,
)
routes.post(
  '/requisition/my/requests',
  upload.any(),
  validation(myRequisitionCreateSchema),
  myRequisitionCreateController,
)
routes.put(
  '/requisition/my/requests/:id/recall',
  validation(myRequisitionRecallSchema),
  myRequisitionRecallController,
)
routes.put(
  '/requisition/my/requests/:id/cancel',
  validation(requisitionIdSchema),
  myRequisitionCancelController,
)
routes.put(
  '/requisition/my/requests/:id/confirm-receipt',
  validation(requisitionIdSchema),
  myRequisitionConfirmReceiptController,
)

// Leave Management (B107)
routes.use('/leave', hrmsLeaveRoute)

// Exit Management
routes.use('/exit', hrmsExitRoute)

// Onboarding and Confirmation (B205)
routes.use('/', onboardingRoute)
routes.use('/inventory', hr, inventoryRoute)
// the Loans router checks the permission of each screen and then the HR admin guard itself
routes.use('/loans', loanRoute)
// Training Management (B301): HRMS admins only, limited to the admin's organizations
routes.use('/training', trainingRoute)
// the employee's own training requests (Self Service): no HR guard, every call is limited to the signed-in employee
routes.use('/my-training', myTrainingRoute)
// the employee's own loans (Self Service): no HR guard, every call is limited to the signed-in employee
routes.use('/my-loans', myLoanRoute)
routes.use('/my-workspace', workspaceRoute)
routes.use('/my-whistleblowing', myWhistleblowingRoute)
routes.use('/whistleblowing', whistleblowingRoute)
// B103 generated letters register / generation service and lookup values (HR only)
routes.get('/letters/types', hr, ll.registerTypes)
routes.get('/letters', hr, ll.registerList)
routes.post('/letters/generate', hr, ll.registerGenerate)
routes.get('/letters/:id/preview', hr, ll.registerPreview)
routes.get('/lookups/types', hr, ll.lookupTypes)
routes.get('/lookups/:type', hr, ll.lookupList)
routes.post('/lookups', hr, ll.lookupCreate)
routes.put('/lookups/:id', hr, ll.lookupUpdate)
routes.delete('/lookups/:id', hr, ll.lookupDelete)
// B103 Head of Department (HR only)
routes.get('/departments/hod', hr, departmentHodList)
routes.put('/departments/:id/hod', hr, departmentHodSet)
// scheduled jobs, run by hand by HR (same code as the cron jobs)
routes.post('/jobs/leave-accrual-rollover', hr, runLeaveAccrualRollover)
routes.post('/jobs/leave-notifications', hr, runLeaveNotifications)
routes.post('/jobs/approval-reminders', hr, runApprovalReminders)
routes.post('/jobs/celebrations', hr, runCelebrationNotifications)

export const hrmsRoute = routes
