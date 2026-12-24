import { Router } from 'express'
import { validation } from '@/infrastructure/helpers/validator'
import { requireHrAdmin as hr } from '@/application/utils/middlewares/requireHrAdmin'
import { bulkUploadFile } from '@/application/utils/middlewares/bulkUploadMiddleware'
import upload from '@/application/utils/middlewares/multerMiddleware'
import * as c from '../controller/hrms/onboardingController'
import * as s from '../validation/hrms/onboardingSchema'

/** B205 Onboarding and Confirmation (HR only), mounted at /hrms */
const routes = Router()

// Applicants
routes.get('/onboarding/applicants/stats', hr, c.applicantStats)
routes.get('/onboarding/applicants/bulk-upload/template', hr, c.applicantBulkTemplate)
routes.post('/onboarding/applicants/bulk-upload', hr, bulkUploadFile(), c.applicantBulkUpload)
routes.get('/onboarding/applicants', hr, validation(s.applicantListSchema), c.applicantList)
routes.post('/onboarding/applicants', hr, validation(s.applicantCreateSchema), c.applicantCreate)
routes.get('/onboarding/applicants/:id', hr, c.applicantGet)
routes.put('/onboarding/applicants/:id', hr, validation(s.applicantUpdateSchema), c.applicantUpdate)
routes.delete('/onboarding/applicants/:id', hr, c.applicantDelete)
routes.put('/onboarding/applicants/:id/offer-status', hr, validation(s.applicantOfferStatusSchema), c.applicantOfferStatus)
routes.put('/onboarding/applicants/:id/buddy', hr, validation(s.applicantBuddySchema), c.applicantBuddy)
routes.post('/onboarding/applicants/:id/offer-letter', hr, validation(s.applicantOfferLetterSchema), c.applicantOfferLetter)
routes.post('/onboarding/applicants/:id/convert', hr, validation(s.applicantConvertSchema), c.applicantConvert)

// Onboarding templates
routes.get('/onboarding/templates/active', hr, c.onboardingTemplateActive)
routes.get('/onboarding/templates', hr, validation(s.onboardingListSchema), c.onboardingTemplateList)
routes.post('/onboarding/templates', hr, validation(s.onboardingTemplateCreateSchema), c.onboardingTemplateSave)
routes.put('/onboarding/templates/:id', hr, validation(s.onboardingTemplateEditSchema), c.onboardingTemplateSave)
routes.delete('/onboarding/templates/:id', hr, c.onboardingTemplateDelete)

// Onboarding batches
routes.get('/onboarding/batches', hr, validation(s.onboardingListSchema), c.batchList)
routes.post('/onboarding/batches', hr, validation(s.batchCreateSchema), c.batchSave)
routes.get('/onboarding/batches/:id', hr, c.batchGet)
routes.put('/onboarding/batches/:id', hr, validation(s.batchEditSchema), c.batchSave)
routes.delete('/onboarding/batches/:id', hr, c.batchDelete)
routes.put('/onboarding/batches/:id/applicants', hr, validation(s.batchApplicantsSchema), c.batchApplicants)

// Offer / confirmation letter templates (multipart, with the letterhead and signature images)
const letterImages = upload.fields([{ name: 'background_image', maxCount: 1 }, { name: 'signature_image', maxCount: 1 }])
routes.get('/letter-templates/placeholders', hr, validation(s.letterPlaceholdersSchema), c.letterPlaceholders)
routes.get('/letter-templates', hr, validation(s.letterListSchema), c.letterTemplateList)
routes.post('/letter-templates', hr, letterImages, c.letterTemplateSave)
routes.get('/letter-templates/:id', hr, c.letterTemplateGet)
routes.put('/letter-templates/:id', hr, letterImages, c.letterTemplateSave)
routes.delete('/letter-templates/:id', hr, c.letterTemplateDelete)

// Generated letters: approval, sending, preview
routes.get('/letter-requests', hr, validation(s.letterListSchema), c.letterRequestList)
routes.post('/letter-requests/:id/decision', hr, validation(s.letterDecisionSchema), c.letterRequestDecision)
routes.put('/letter-requests/:id/cancel', hr, c.letterRequestCancel)
routes.post('/letter-requests/:id/send', hr, validation(s.letterSendSchema), c.letterSend)
routes.get('/letter-requests/:id/preview', hr, c.letterPreview)

// Confirmation
routes.get('/confirmation/policies/active', hr, c.confirmationPolicyActive)
routes.get('/confirmation/policies', hr, validation(s.onboardingListSchema), c.confirmationPolicyList)
routes.post('/confirmation/policies', hr, validation(s.confirmationPolicyCreateSchema), c.confirmationPolicySave)
routes.get('/confirmation/policies/:id', hr, c.confirmationPolicyGet)
routes.put('/confirmation/policies/:id', hr, validation(s.confirmationPolicyEditSchema), c.confirmationPolicySave)
routes.delete('/confirmation/policies/:id', hr, c.confirmationPolicyDelete)
routes.get('/confirmation/employees', hr, validation(s.confirmationListSchema), c.confirmationList)
routes.get('/confirmation/requests', hr, validation(s.confirmationRequestListSchema), c.confirmationRequestList)
routes.post('/confirmation/requests', hr, validation(s.confirmationRequestCreateSchema), c.confirmationRequestCreate)
routes.post('/confirmation/requests/:id/decision', hr, validation(s.confirmationDecisionSchema), c.confirmationRequestDecision)
routes.get('/confirmation/bulk-upload/template', hr, c.confirmationBulkTemplate)
routes.post('/confirmation/bulk-upload', hr, bulkUploadFile(), c.confirmationBulkUpload)
routes.post('/confirmation/letters/bulk-send', hr, validation(s.confirmationLettersSchema), c.confirmationLettersBulkSend)

export const onboardingRoute = routes
