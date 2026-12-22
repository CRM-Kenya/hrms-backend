import { Router } from 'express'
import { validation } from '@/infrastructure/helpers/validator'
import { requireHrAdmin as hr } from '@/application/utils/middlewares/requireHrAdmin'
import {
  exitEmployeeSchema,
  exitRequestCreateSchema,
  exitRequestDecisionSchema,
  exitRequestLastWorkingDaySchema,
  myExitCreateSchema,
  myExitTaskSchema,
  exitOngoingUpdateSchema,
} from '../validation/hrms/exitRequestSchema'
import {
  exitEmployeeController,
  exitFinancialStatementController,
  exitHistoryController,
  exitMastersController,
  exitOverviewController,
  exitRequestCancelController,
  exitRequestCreateController,
  exitRequestDecisionController,
  exitRequestLastWorkingDayController,
  exitRequestListController,
  exitRequestNudgeController,
  expiringContractsController,
  getExitRequestController,
} from '../controller/hrms/exitRequestController'
import upload from '@/application/utils/middlewares/multerMiddleware'
import * as c from '../controller/hrms/exitSetupController'
import * as my from '../controller/hrms/exitSelfController'
import {
  exitListSchema,
  exitModeCreateSchema,
  exitModeSelectionSchema,
  exitModeEditSchema,
  exitReasonCreateSchema,
  exitReasonBulkSchema,
  exitReasonDeleteSchema,
  exitReasonEditSchema,
  exitBenefitCreateSchema,
  exitBenefitEditSchema,
  exitActivityCreateSchema,
  exitActivityEditSchema,
  exitSettingsSchema,
  exitNotificationSchema,
  exitPolicyCreateSchema,
  exitPolicyEditSchema,
  certificateTemplateCreateSchema,
  certificateTemplateEditSchema,
  certificateCreateSchema,
  certificateActionSchema,
  exitUploadSchema,
  exitChangeModeSchema,
  exitReinstateSchema,
} from '../validation/hrms/exitSetupSchema'

const routes = Router()

/** query validation shared by the list routes */
const list = validation(exitListSchema)

// Exit Management (admin side), mounted at /hrms/exit. Self Service reads only the masters
// Self Service: the signed-in employee's own exit and the clearance tasks assigned to them (no HR guard, own data only)
routes.get('/my/exit', my.myExitController)
routes.post('/my/exit', validation(myExitCreateSchema), my.myExitCreateController)
routes.post('/my/exit/letter', upload.single('file'), my.myExitLetterUpload)
routes.put('/my/exit/:id/cancel', my.myExitCancelController)
routes.get('/my/tasks', my.myExitTasksController)
routes.put('/my/tasks/:id', validation(myExitTaskSchema), my.myExitTaskUpdateController)

routes.get('/ongoing', hr, my.exitOngoingList)
routes.post('/ongoing/run-reminders', hr, c.exitRemindersRun)
routes.put('/ongoing/:id', hr, validation(exitOngoingUpdateSchema), my.exitOngoingUpdate)

routes.get('/overview', hr, exitOverviewController)
routes.get('/masters', exitMastersController)
routes.get('/history', hr, exitHistoryController)
routes.get('/expiring-contracts', hr, expiringContractsController)
routes.get('/requests', hr, exitRequestListController)
routes.post('/requests', hr, validation(exitRequestCreateSchema), exitRequestCreateController)
routes.get('/requests/:id', hr, getExitRequestController)
routes.get('/requests/:id/financial-statement', hr, exitFinancialStatementController)
routes.post('/requests/:id/decision', hr, validation(exitRequestDecisionSchema), exitRequestDecisionController)
routes.post('/requests/:id/nudge', hr, exitRequestNudgeController)
routes.put('/requests/:id/last-working-day', hr, validation(exitRequestLastWorkingDaySchema), exitRequestLastWorkingDayController)
routes.put('/requests/:id/cancel', hr, exitRequestCancelController)
routes.post('/requests/:id/exit-employee', hr, validation(exitEmployeeSchema), exitEmployeeController)

// Setup: exit modes, reasons, benefits, activities, settings, policies and certificates (HR only)
routes.get('/setup/options', hr, c.exitSetupOptions)

routes.get('/modes', hr, c.exitModeList)
routes.post('/modes', hr, validation(exitModeCreateSchema), c.exitModeSave)
routes.put('/modes/selection', hr, validation(exitModeSelectionSchema), c.exitModeSelection)
routes.put('/modes/:id', hr, validation(exitModeEditSchema), c.exitModeSave)

routes.get('/reasons', hr, list, c.exitReasonList)
routes.post('/reasons', hr, validation(exitReasonCreateSchema), c.exitReasonSave)
routes.post('/reasons/bulk', hr, validation(exitReasonBulkSchema), c.exitReasonBulk)
routes.post('/reasons/delete', hr, validation(exitReasonDeleteSchema), c.exitReasonDelete)
routes.put('/reasons/:id', hr, validation(exitReasonEditSchema), c.exitReasonSave)

routes.get('/benefits', hr, list, c.exitBenefitList)
routes.post('/benefits', hr, validation(exitBenefitCreateSchema), c.exitBenefitSave)
routes.put('/benefits/:id', hr, validation(exitBenefitEditSchema), c.exitBenefitSave)
routes.delete('/benefits/:id', hr, c.exitBenefitDelete)

routes.get('/activities', hr, list, c.exitActivityList)
routes.post('/activities', hr, validation(exitActivityCreateSchema), c.exitActivitySave)
routes.get('/activities/:id', hr, c.exitActivityGet)
routes.put('/activities/:id', hr, validation(exitActivityEditSchema), c.exitActivitySave)
routes.post('/activities/:id/duplicate', hr, c.exitActivityDuplicate)
routes.delete('/activities/:id', hr, c.exitActivityDelete)

routes.get('/settings', hr, c.exitSettingsGet)
routes.put('/settings', hr, validation(exitSettingsSchema), c.exitSettingsSave)
routes.get('/notification-settings', hr, c.exitNotificationGet)
routes.put('/notification-settings', hr, validation(exitNotificationSchema), c.exitNotificationSave)

routes.get('/policies', hr, list, c.exitPolicyList)
routes.post('/policies', hr, validation(exitPolicyCreateSchema), c.exitPolicySave)
routes.get('/policies/:id', hr, c.exitPolicyGet)
routes.put('/policies/:id', hr, validation(exitPolicyEditSchema), c.exitPolicySave)
routes.delete('/policies/:id', hr, c.exitPolicyDelete)

routes.post('/certificate-images', hr, upload.single('file'), c.certificateImageUpload)
routes.get('/certificate-templates', hr, list, c.certificateTemplateList)
routes.post('/certificate-templates', hr, validation(certificateTemplateCreateSchema), c.certificateTemplateSave)
routes.get('/certificate-templates/:id', hr, c.certificateTemplateGet)
routes.put('/certificate-templates/:id', hr, validation(certificateTemplateEditSchema), c.certificateTemplateSave)
routes.delete('/certificate-templates/:id', hr, c.certificateTemplateDelete)
routes.get('/certificates', hr, list, c.certificateList)
routes.post('/certificates', hr, validation(certificateCreateSchema), c.certificateCreate)
routes.put('/certificates/:id', hr, validation(certificateActionSchema), c.certificateAction)

routes.get('/reinstated', hr, list, c.exitReinstatedList)
routes.post('/history/upload', hr, validation(exitUploadSchema), c.exitUpload)
routes.put('/history/:id/exit-mode', hr, validation(exitChangeModeSchema), c.exitChangeMode)
routes.post('/history/:id/reinstate', hr, validation(exitReinstateSchema), c.exitReinstate)

export const hrmsExitRoute = routes
