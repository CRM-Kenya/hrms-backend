import { Router } from 'express'
import { validation } from '@/infrastructure/helpers/validator'
import { requireHrAdmin as hr } from '@/application/utils/middlewares/requireHrAdmin'
import upload from '@/application/utils/middlewares/multerMiddleware'
import * as c from '../controller/hrms/trainingController'
import * as s from '../validation/hrms/trainingSchema'

// HRMS > Training Management (B301), mounted at /api/v1/hrms/training. HRMS admins only; every call is limited to the admin's organizations.
export const trainingRoute = Router()

trainingRoute.get('/summary', hr, c.trainingSummary)
trainingRoute.get('/programs', hr, validation(s.trainingListSchema), c.trainingProgramList)
trainingRoute.post('/programs', hr, validation(s.trainingProgramCreateSchema), c.trainingProgramCreate)
trainingRoute.get('/programs/:id', hr, c.trainingProgramGet)
trainingRoute.put('/programs/:id', hr, validation(s.trainingProgramEditSchema), c.trainingProgramUpdate)
trainingRoute.delete('/programs/:id', hr, c.trainingProgramDelete)
trainingRoute.post('/programs/:id/status', hr, validation(s.trainingStatusSchema), c.trainingProgramStatus)
trainingRoute.post('/programs/:id/participants', hr, validation(s.trainingNominateSchema), c.trainingParticipantsAdd)
trainingRoute.get('/programs/:id/materials', hr, c.trainingMaterialList)
trainingRoute.post('/programs/:id/materials', hr, upload.single('file'), c.trainingMaterialUpload)
trainingRoute.delete('/materials/:id', hr, c.trainingMaterialDelete)
trainingRoute.get('/programs/:id/feedback', hr, c.trainingFeedbackGet)
trainingRoute.post('/programs/:id/feedback', hr, validation(s.trainingFeedbackSchema), c.trainingFeedbackSend)
trainingRoute.post('/programs/:id/certificates', hr, validation(s.trainingCertificatesSchema), c.trainingCertificatesIssue)
trainingRoute.put('/participants/:id', hr, validation(s.trainingParticipantSchema), c.trainingParticipantUpdate)
trainingRoute.delete('/participants/:id', hr, c.trainingParticipantRemove)
trainingRoute.get('/employees', hr, c.trainingEmployees)
trainingRoute.get('/cpd', hr, validation(s.cpdListSchema), c.trainingCpdList)
trainingRoute.post('/cpd', hr, validation(s.cpdAllocateSchema), c.trainingCpdAllocate)
trainingRoute.put('/cpd/:id', hr, validation(s.cpdUpdateSchema), c.trainingCpdUpdate)
trainingRoute.get('/needs', hr, validation(s.needListSchema), c.trainingNeedList)
trainingRoute.post('/needs', hr, validation(s.needCreateSchema), c.trainingNeedCreate)
trainingRoute.put('/needs/:id', hr, validation(s.needUpdateSchema), c.trainingNeedUpdate)
trainingRoute.delete('/needs/:id', hr, c.trainingNeedDelete)
trainingRoute.get('/settings', hr, c.trainingSettingsGet)
trainingRoute.put('/settings', hr, validation(s.trainingSettingsSchema), c.trainingSettingsSave)
trainingRoute.get('/requests', hr, validation(s.trainingRequestListSchema), c.trainingRequestList)
trainingRoute.get('/requests/:id', hr, c.trainingRequestGet)
trainingRoute.post('/requests/:id/decision', hr, validation(s.trainingRequestDecisionSchema), c.trainingRequestDecision)

// Self Service > Training (B301), mounted at /api/v1/hrms/my-training for any signed-in employee: they only reach their own requests
export const myTrainingRoute = Router()
myTrainingRoute.get('/programs', c.myTrainingPrograms)
myTrainingRoute.get('/cpd', validation(s.myCpdSchema), c.myTrainingCpd)
myTrainingRoute.get('/materials', c.myTrainingMaterials)
myTrainingRoute.get('/feedback', c.myTrainingFeedback)
myTrainingRoute.get('/certificates', c.myTrainingCertificates)
myTrainingRoute.get('/certificates/:id/preview', c.myTrainingCertificatePreview)
myTrainingRoute.get('/needs', validation(s.needListSchema), c.myTrainingNeedList)
myTrainingRoute.post('/needs', validation(s.myNeedCreateSchema), c.myTrainingNeedCreate)
myTrainingRoute.get('/requests', validation(s.trainingRequestListSchema), c.myTrainingList)
myTrainingRoute.post('/requests', validation(s.myTrainingApplySchema), c.myTrainingApply)
myTrainingRoute.post('/requests/:id/cancel', c.myTrainingCancel)
