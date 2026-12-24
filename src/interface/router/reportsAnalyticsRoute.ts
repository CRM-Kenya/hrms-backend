import { Router } from 'express'
import { validation } from '@/infrastructure/helpers/validator'
import { requireHrAdmin as hr, scopeByViewer } from '@/application/utils/middlewares/requireHrAdmin'
import * as c from '../controller/hrms/reportsAnalyticsController'
import * as s from '../validation/hrms/reportsAnalyticsSchema'

/** HRMS > Reports and Analytics. Everything is for HRMS admins, except running a report that was shared with you. */
const routes = Router()
const byId = validation(s.reportIdSchema)

routes.get('/catalog', hr, c.raCatalog)
routes.get('/overview', hr, c.raOverview)
routes.get('/library', hr, c.raLibrary)
routes.post('/preview', hr, validation(s.reportPreviewSchema), c.raPreview)
routes.post('/charts', hr, validation(s.reportChartSchema), c.raChart)

routes.get('/reports/shared-with-me', c.raSharedWithMe)
routes.post('/reports', hr, validation(s.reportCreateSchema), c.raReportCreate)
// anyone with the report (its owner, an HRMS admin, or someone it was shared with) runs it: an HRMS admin sees the employees of their
// organizations, everybody else those of their own organization
routes.get('/reports/:ref/run', scopeByViewer, c.raReportRun)
routes.post('/reports/:ref/duplicate', hr, c.raReportDuplicate)
routes.put('/reports/:id', hr, validation(s.reportUpdateSchema), c.raReportUpdate)
routes.put('/reports/:id/rename', hr, validation(s.reportRenameSchema), c.raReportRename)
routes.put('/reports/:id/share', hr, validation(s.reportShareSchema), c.raReportShare)
routes.put('/reports/:id/share-decision', hr, validation(s.reportShareDecisionSchema), c.raReportShareDecision)
routes.delete('/reports/:id', hr, byId, c.raReportDelete)

routes.get('/schedules', hr, c.raSchedules)
routes.post('/schedules', hr, validation(s.scheduleCreateSchema), c.raScheduleCreate)
routes.post('/schedules/run', hr, c.raSchedulesRun)
routes.post('/schedules/:id/run', hr, byId, c.raScheduleRunNow)
routes.put('/schedules/:id/cancel', hr, byId, c.raScheduleCancel)
routes.delete('/schedules/:id', hr, byId, c.raScheduleDelete)

routes.get('/dashboards', hr, c.raDashboards)
routes.post('/dashboards', hr, validation(s.dashboardCreateSchema), c.raDashboardCreate)
routes.get('/dashboards/:ref', hr, c.raDashboardGet)
routes.post('/dashboards/:ref/duplicate', hr, c.raDashboardDuplicate)
routes.put('/dashboards/:id', hr, validation(s.dashboardUpdateSchema), c.raDashboardUpdate)
routes.delete('/dashboards/:id', hr, byId, c.raDashboardDelete)

routes.get('/settings', hr, c.raSettings)
routes.put('/settings', hr, validation(s.reportSettingsSchema), c.raSettingsSave)
routes.get('/audit', hr, c.raAudit)

export const reportsAnalyticsRoute = routes
