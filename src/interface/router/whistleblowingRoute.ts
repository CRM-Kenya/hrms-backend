import { Router } from 'express'
import { validation } from '@/infrastructure/helpers/validator'
import { requireHrAdmin as hr } from '@/application/utils/middlewares/requireHrAdmin'
import * as c from '../controller/hrms/whistleblowingController'
import * as s from '../validation/hrms/whistleblowingSchema'

// Self Service > Speak up (B306), mounted at /api/v1/hrms/my-whistleblowing for any signed-in employee: make a confidential report and follow it.
// A report made anonymously is never linked to the employee, so it is not listed here; the tracking code is the only way back to it.
export const myWhistleblowingRoute = Router()
myWhistleblowingRoute.get('/access', c.myWhistleblowingAccess)
myWhistleblowingRoute.post('/reports', validation(s.wbSubmitSchema), c.myWhistleblowingSubmit)
myWhistleblowingRoute.get('/reports', c.myWhistleblowingReports)
myWhistleblowingRoute.post('/track', validation(s.wbTrackSchema), c.myWhistleblowingTrack)

// Case handling, mounted at /api/v1/hrms/whistleblowing. Reports and the timeline: designated case handlers only (checked in the use
// case, limited to the organizations of the handler; being an HRMS admin is not enough). Choosing the handlers: HRMS admins.
export const whistleblowingRoute = Router()
whistleblowingRoute.get('/summary', c.whistleblowingSummary)
whistleblowingRoute.get('/reports', validation(s.wbListSchema), c.whistleblowingReportList)
whistleblowingRoute.get('/reports/:id', c.whistleblowingReportGet)
whistleblowingRoute.put('/reports/:id', validation(s.wbReportUpdateSchema), c.whistleblowingReportUpdate)
whistleblowingRoute.post('/reports/:id/actions', validation(s.wbActionAddSchema), c.whistleblowingActionAdd)
whistleblowingRoute.put('/actions/:id', validation(s.wbActionUpdateSchema), c.whistleblowingActionUpdate)
whistleblowingRoute.get('/handlers', hr, validation(s.wbHandlerListSchema), c.whistleblowingHandlerList)
whistleblowingRoute.post('/handlers', hr, validation(s.wbHandlerAddSchema), c.whistleblowingHandlerAdd)
whistleblowingRoute.delete('/handlers/:id', hr, c.whistleblowingHandlerRemove)
