import { Router } from 'express'
import { validation } from '@/infrastructure/helpers/validator'
import { hrmsRoleCreateSchema, hrmsRoleEditSchema } from '../validation/hrms/hrmsRoleSchema'
import {
  assignAdminHrmsAccessCreateSchema,
  assignAdminHrmsAccessEditSchema,
  hrmsAdminSaveSchema,
} from '../validation/hrms/assignAdminHrmsAccessSchema'
import { workflowCreateSchema, workflowEditSchema } from '../validation/hrms/workflowSchema'
import { requireSystemControl } from '@/application/utils/middlewares/requireHrAdmin'
import {
  surveyQuestionCategoryCreateSchema,
  surveyQuestionCategoryEditSchema,
} from '../validation/hrms/surveyQuestionCategorySchema'
import { surveyQuestionCreateSchema, surveyQuestionEditSchema } from '../validation/hrms/surveyQuestionSchema'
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
  employeeContractBulkUploadController,
} from '../controller/hrms/employeeContractController'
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
  employeeDocumentTypeCreateSchema,
  employeeDocumentTypeEditSchema,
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
  employeeRecordParamsSchema,
} from '../validation/hrms/employeeProfileSchema'
import {
  employeePhoneVerifyController,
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
  employeeDocumentTypeActiveListController,
  employeeDocumentTypeCreateController,
  employeeDocumentTypeDeleteController,
  employeeDocumentTypeEditController,
  employeeDocumentTypeListController,
  employeeDocumentUploadController,
  employeeDocumentVerifyController,
  getEmployeeDocumentTypeController,
} from '../controller/hrms/employeeDocumentController'

import { hrmsLeaveRoute } from './hrmsLeaveRoute'
import { hrmsExitRoute } from './hrmsExitRoute'

const routes = Router()

// HRMS Roles (master)
routes.post('/roles', validation(hrmsRoleCreateSchema), hrmsRoleCreateController)
routes.get('/roles', hrmsRoleListController)
routes.get('/roles/active', hrmsRoleActiveListController)
routes.get('/roles/:id', getHrmsRoleController)
routes.put('/roles/:id', validation(hrmsRoleEditSchema), hrmsRoleEditController)
routes.delete('/roles/:id', hrmsRoleDeleteController)

// Assign Admin HRMS Access
routes.post('/admin-access', validation(assignAdminHrmsAccessCreateSchema), assignAdminHrmsAccessCreateController)
routes.get('/admin-access', assignAdminHrmsAccessListController)
routes.get('/admin-access/employee/:employee_id', assignAdminHrmsAccessByEmployeeController)
// System Control > Admins: all roles of an admin per company
routes.get('/admin-access/admins', hrmsAdminListController)
routes.get('/admin-access/admins/:employee_id', hrmsAdminDetailController)
routes.put('/admin-access/admins/:employee_id', validation(hrmsAdminSaveSchema), hrmsAdminSaveController)
routes.delete('/admin-access/admins/:employee_id', hrmsAdminDeleteController)
routes.get('/admin-access/:id', getAssignAdminHrmsAccessController)
routes.put('/admin-access/:id', validation(assignAdminHrmsAccessEditSchema), assignAdminHrmsAccessEditController)
routes.delete('/admin-access/:id', assignAdminHrmsAccessDeleteController)

// Workflows (master)
routes.post('/workflows', requireSystemControl, validation(workflowCreateSchema), workflowCreateController)
routes.get('/workflows', workflowListController)
routes.get('/workflows/active', workflowActiveListController)
routes.get('/workflows/:id', getWorkflowController)
routes.put('/workflows/:id', requireSystemControl, validation(workflowEditSchema), workflowEditController)
routes.delete('/workflows/:id', requireSystemControl, workflowDeleteController)

// Survey Question Categories (master)
routes.post('/survey-categories', validation(surveyQuestionCategoryCreateSchema), surveyQuestionCategoryCreateController)
routes.get('/survey-categories', surveyQuestionCategoryListController)
routes.get('/survey-categories/active', surveyQuestionCategoryActiveListController)
routes.get('/survey-categories/:id', getSurveyQuestionCategoryController)
routes.put('/survey-categories/:id', validation(surveyQuestionCategoryEditSchema), surveyQuestionCategoryEditController)
routes.delete('/survey-categories/:id', surveyQuestionCategoryDeleteController)

// Survey Questions Library (master)
routes.post('/survey-questions', validation(surveyQuestionCreateSchema), surveyQuestionCreateController)
routes.get('/survey-questions', surveyQuestionListController)
routes.get('/survey-questions/active', surveyQuestionActiveListController)
routes.get('/survey-questions/:id', getSurveyQuestionController)
routes.put('/survey-questions/:id', validation(surveyQuestionEditSchema), surveyQuestionEditController)
routes.delete('/survey-questions/:id', surveyQuestionDeleteController)

// Surveys
routes.post('/surveys', validation(surveyCreateSchema), surveyCreateController)
routes.get('/surveys', surveyListController)
routes.get('/surveys/:id', getSurveyController)
routes.put('/surveys/:id', validation(surveyEditSchema), surveyEditController)
routes.delete('/surveys/:id', surveyDeleteController)

// Survey Administrations (participants, duration, anonymity) and their responses
routes.get('/surveys/:id/administrations', surveyAdministrationListController)
routes.post('/surveys/:id/administrations', validation(surveyAdministrationCreateSchema), surveyAdministrationCreateController)
routes.get('/surveys/:id/administrations/:administration_id', getSurveyAdministrationController)
routes.put(
  '/surveys/:id/administrations/:administration_id',
  validation(surveyAdministrationEditSchema),
  surveyAdministrationEditController,
)
routes.delete('/surveys/:id/administrations/:administration_id', surveyAdministrationDeleteController)
routes.get('/surveys/:id/administrations/:administration_id/responses', getSurveyAdministrationResponsesController)

// Survey Questions & Question Order
routes.get('/surveys/:id/questions', surveyAssignedQuestionListController)
routes.post('/surveys/:id/questions', validation(surveyAssignedQuestionAddSchema), surveyAssignedQuestionAddController)
routes.post('/surveys/:id/questions/copy', validation(surveyAssignedQuestionCopySchema), surveyAssignedQuestionCopyController)
routes.put('/surveys/:id/questions/order', validation(surveyAssignedQuestionOrderSchema), surveyAssignedQuestionOrderController)
routes.put(
  '/surveys/:id/questions/:question_id',
  validation(surveyAssignedQuestionCompulsorySchema),
  surveyAssignedQuestionCompulsoryController,
)
routes.delete('/surveys/:id/questions/:question_id', surveyAssignedQuestionRemoveController)

// My Surveys (employee side, :id = administration id: list, questions & responses, answer)
routes.get('/my-surveys', mySurveyListController)
routes.get('/my-surveys/:id', getMySurveyController)
routes.put('/my-surveys/:id/answers', validation(mySurveyAnswersSchema), saveMySurveyAnswersController)

// Employee Contract Plan (bulk update of contract type & contract period)
routes.get('/employee-contracts/bulk-upload/template', employeeContractBulkTemplateController)
routes.post('/employee-contracts/bulk-upload', bulkUploadFile(), employeeContractBulkUploadController)

// Announcements (list returns the logged-in employee's announcements)
routes.get('/announcements', announcementListController)
routes.post('/announcements', validation(announcementSchema), announcementCreateController)
routes.get('/announcements/:id', getannouncementController)
routes.put('/announcements/:id', validation(announcementSchema), announcementEditController)

// Employee module (B102): document types master
routes.get('/employee-document-types', employeeDocumentTypeListController)
routes.post('/employee-document-types', validation(employeeDocumentTypeCreateSchema), employeeDocumentTypeCreateController)
routes.get('/employee-document-types/active', employeeDocumentTypeActiveListController)
routes.get('/employee-document-types/:id', getEmployeeDocumentTypeController)
routes.put('/employee-document-types/:id', validation(employeeDocumentTypeEditSchema), employeeDocumentTypeEditController)
routes.delete('/employee-document-types/:id', employeeDocumentTypeDeleteController)

// Employee module (B102): details admin view, profile tab and phone verification
routes.get('/employees/:employee_id/details', validation(employeeDetailsSchema), getEmployeeDetailsController)
routes.put('/employees/:employee_id/profile', validation(employeeProfileUpdateSchema), employeeProfileUpdateController)
routes.post(
  '/employees/:employee_id/phone-verification',
  validation(employeePhoneVerificationSchema),
  employeePhoneVerifyController,
)

// Employee module (B102): addresses
routes.get('/employees/:employee_id/addresses', validation(employeeParamSchema), employeeAddressListController)
routes.post('/employees/:employee_id/addresses', validation(employeeAddressCreateSchema), employeeAddressCreateController)
routes.get('/employees/:employee_id/addresses/:id', validation(employeeRecordParamsSchema), getEmployeeAddressController)
routes.put('/employees/:employee_id/addresses/:id', validation(employeeAddressEditSchema), employeeAddressEditController)
routes.delete('/employees/:employee_id/addresses/:id', validation(employeeRecordParamsSchema), employeeAddressDeleteController)

// Employee module (B102): dependants, family and next of kin
routes.get('/employees/:employee_id/family', validation(employeeFamilyListSchema), employeeFamilyListController)
routes.post('/employees/:employee_id/family', validation(employeeFamilyCreateSchema), employeeFamilyCreateController)
routes.get('/employees/:employee_id/family/:id', validation(employeeRecordParamsSchema), getEmployeeFamilyController)
routes.put('/employees/:employee_id/family/:id', validation(employeeFamilyEditSchema), employeeFamilyEditController)
routes.delete('/employees/:employee_id/family/:id', validation(employeeRecordParamsSchema), employeeFamilyDeleteController)

// Employee module (B102): CV details - education and experience
routes.get('/employees/:employee_id/education', validation(employeeParamSchema), employeeEducationListController)
routes.post('/employees/:employee_id/education', validation(employeeEducationCreateSchema), employeeEducationCreateController)
routes.get('/employees/:employee_id/education/:id', validation(employeeRecordParamsSchema), getEmployeeEducationController)
routes.put('/employees/:employee_id/education/:id', validation(employeeEducationEditSchema), employeeEducationEditController)
routes.delete('/employees/:employee_id/education/:id', validation(employeeRecordParamsSchema), employeeEducationDeleteController)
routes.get('/employees/:employee_id/experience', validation(employeeParamSchema), employeeExperienceListController)
routes.post('/employees/:employee_id/experience', validation(employeeExperienceCreateSchema), employeeExperienceCreateController)
routes.get('/employees/:employee_id/experience/:id', validation(employeeRecordParamsSchema), getEmployeeExperienceController)
routes.put('/employees/:employee_id/experience/:id', validation(employeeExperienceEditSchema), employeeExperienceEditController)
routes.delete('/employees/:employee_id/experience/:id', validation(employeeRecordParamsSchema), employeeExperienceDeleteController)

// Employee module (B102): certifications and trainings
routes.get('/employees/:employee_id/certifications', validation(employeeParamSchema), employeeCertificationListController)
routes.post(
  '/employees/:employee_id/certifications',
  validation(employeeCertificationCreateSchema),
  employeeCertificationCreateController,
)
routes.get('/employees/:employee_id/certifications/:id', validation(employeeRecordParamsSchema), getEmployeeCertificationController)
routes.put(
  '/employees/:employee_id/certifications/:id',
  validation(employeeCertificationEditSchema),
  employeeCertificationEditController,
)
routes.delete(
  '/employees/:employee_id/certifications/:id',
  validation(employeeRecordParamsSchema),
  employeeCertificationDeleteController,
)

// Employee module (B102): typed document uploads and verification
routes.get('/employees/:employee_id/documents', validation(employeeDocumentListSchema), employeeDocumentListController)
routes.post(
  '/employees/:employee_id/documents',
  upload.single('file'),
  validation(employeeDocumentUploadSchema),
  employeeDocumentUploadController,
)
routes.put('/employees/:employee_id/documents/:id', validation(employeeDocumentEditSchema), employeeDocumentEditController)
routes.delete('/employees/:employee_id/documents/:id', validation(employeeRecordParamsSchema), employeeDocumentDeleteController)
routes.put(
  '/employees/:employee_id/documents/:id/verification',
  validation(employeeDocumentVerificationSchema),
  employeeDocumentVerifyController,
)

// Requisition Management: expense, overtime and service policies (admin)
routes.get('/requisition/lookups', requisitionLookupsController)
routes.get('/requisition/dashboard', validation(requisitionDashboardSchema), requisitionDashboardController)
routes.get('/requisition/policies', validation(requisitionPolicyListSchema), requisitionPolicyListController)
routes.post('/requisition/policies', validation(requisitionPolicyCreateSchema), requisitionPolicyCreateController)
routes.get('/requisition/policies/:id', validation(requisitionIdSchema), getRequisitionPolicyController)
routes.put('/requisition/policies/:id', validation(requisitionPolicyEditSchema), requisitionPolicyEditController)
routes.delete('/requisition/policies/:id', validation(requisitionIdSchema), requisitionPolicyDeleteController)

// Requisition Management: requests, approvals, comments and payments
routes.get('/requisition/requests', validation(requisitionRequestListSchema), requisitionRequestListController)
routes.get('/requisition/requests/:id', validation(requisitionIdSchema), getRequisitionRequestController)
routes.post('/requisition/requests/:id/decision', validation(requisitionDecisionSchema), requisitionDecisionController)
routes.post('/requisition/requests/:id/recall-decision', validation(requisitionDecisionSchema), requisitionRecallDecisionController)
routes.get('/requisition/requests/:id/comments', validation(requisitionIdSchema), requisitionCommentListController)
routes.post('/requisition/requests/:id/comments', validation(requisitionCommentSchema), requisitionCommentAddController)
routes.post('/requisition/requests/:id/payment', validation(requisitionPaymentSchema), requisitionPaymentController)
routes.get('/requisition/transactions', validation(requisitionTransactionListSchema), requisitionTransactionListController)

// Requisition Management: employee side (logged-in employee)
routes.get('/requisition/my/policies', validation(myRequisitionPoliciesSchema), myRequisitionPoliciesController)
routes.get('/requisition/my/requests', validation(myRequisitionListSchema), myRequisitionListController)
routes.post('/requisition/my/requests', upload.any(), validation(myRequisitionCreateSchema), myRequisitionCreateController)
routes.put('/requisition/my/requests/:id/recall', validation(myRequisitionRecallSchema), myRequisitionRecallController)
routes.put('/requisition/my/requests/:id/cancel', validation(requisitionIdSchema), myRequisitionCancelController)
routes.put('/requisition/my/requests/:id/confirm-receipt', validation(requisitionIdSchema), myRequisitionConfirmReceiptController)

// Leave Management (B107)
routes.use('/leave', hrmsLeaveRoute)

// Exit Management
routes.use('/exit', hrmsExitRoute)

export const hrmsRoute = routes
