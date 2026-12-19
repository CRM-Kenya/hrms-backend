import { NextFunction, Request, Response } from 'express'
import * as ra from '@/application/useCase/hrms/reportsAnalyticsUseCase'
import { queryNumber, runLeaveUseCase } from './leaveDeps'

const actorOf = (req: Request) => Number(req.user?.employee_id)
const idOf = (req: Request) => Number(req.params.id)
const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : undefined)
const dayOf = (value: unknown) => {
  const v = text(value)
  return v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined
}
const pageOf = (req: Request, fallback = 10) => ({ page: Math.max(queryNumber(req.query.page) ?? 1, 1), pageSize: Math.min(queryNumber(req.query.pageSize) ?? fallback, 100) })

const handle =
  (work: (req: Request, t: Parameters<Parameters<typeof runLeaveUseCase>[2]>[0]) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) =>
    runLeaveUseCase(res, next, (t) => work(req, t))

export const raCatalog = handle((_req, t) => ra.reportCatalogUseCase(t))
export const raOverview = handle((_req, t) => ra.reportOverviewUseCase(t))
export const raLibrary = handle((req, t) => ra.reportLibraryUseCase({ module: text(req.query.module), q: text(req.query.q), ...pageOf(req) }, t))
export const raPreview = handle((req, t) => ra.reportPreviewUseCase(req.body, t))
export const raChart = handle((req) => ra.reportChartUseCase(req.body))

export const raReportCreate = handle((req, t) => ra.reportCreateUseCase(req.body, actorOf(req), t))
export const raReportUpdate = handle((req, t) => ra.reportUpdateUseCase(idOf(req), req.body, actorOf(req), t))
export const raReportRename = handle((req, t) => ra.reportRenameUseCase(idOf(req), req.body.name, actorOf(req), t))
export const raReportDuplicate = handle((req, t) => ra.reportDuplicateUseCase(String(req.params.ref), actorOf(req), t))
export const raReportDelete = handle((req, t) => ra.reportDeleteUseCase(idOf(req), actorOf(req), t))
export const raReportShare = handle((req, t) => ra.reportShareUseCase(idOf(req), req.body.employee_ids, actorOf(req), t))
export const raReportShareDecision = handle((req, t) => ra.reportShareDecisionUseCase(idOf(req), req.body.decision, actorOf(req), t))
export const raSharedWithMe = handle((req, t) => ra.reportsSharedWithMeUseCase(actorOf(req), t))

/** `export=true` returns every row (up to 20000) for the CSV download */
export const raReportRun = handle((req, t) => {
  const exporting = req.query.export === 'true' || req.query.export === '1'
  return ra.reportRunUseCase(
    String(req.params.ref),
    { q: text(req.query.q), ...pageOf(req), sort_by: text(req.query.sort_by), sort_dir: text(req.query.sort_dir), exporting },
    actorOf(req),
    t,
  )
})

export const raSchedules = handle((req, t) => ra.reportSchedulesUseCase({ q: text(req.query.q), status: text(req.query.status), ...pageOf(req) }, t))
export const raScheduleCreate = handle((req, t) => ra.reportScheduleCreateUseCase(req.body, actorOf(req), t))
export const raScheduleCancel = handle((req, t) => ra.reportScheduleCancelUseCase(idOf(req), actorOf(req), t))
export const raScheduleDelete = handle((req, t) => ra.reportScheduleDeleteUseCase(idOf(req), actorOf(req), t))

export const raDashboards = handle((_req, t) => ra.dashboardsListUseCase(t))
export const raDashboardGet = handle((req, t) => ra.dashboardGetUseCase(String(req.params.ref), t))
export const raDashboardCreate = handle((req, t) => ra.dashboardCreateUseCase(req.body, actorOf(req), t))
export const raDashboardUpdate = handle((req, t) => ra.dashboardUpdateUseCase(idOf(req), req.body, actorOf(req), t))
export const raDashboardDuplicate = handle((req, t) => ra.dashboardDuplicateUseCase(String(req.params.ref), actorOf(req), t))
export const raDashboardDelete = handle((req, t) => ra.dashboardDeleteUseCase(idOf(req), actorOf(req), t))

export const raSettings = handle((_req, t) => ra.reportSettingsUseCase(t))
export const raSettingsSave = handle((req, t) => ra.reportSettingsSaveUseCase(req.body, actorOf(req), t))
export const raAudit = handle((req, t) => ra.reportAuditUseCase({ action: text(req.query.action), q: text(req.query.q), from: dayOf(req.query.from), to: dayOf(req.query.to), ...pageOf(req, 20) }, t))
