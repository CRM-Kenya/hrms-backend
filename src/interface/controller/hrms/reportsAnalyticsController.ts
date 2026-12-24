import { ParamsDictionary } from 'express-serve-static-core'
import { ParsedQs } from 'qs'
import {
  GetApiV1HrmsReportsAnalyticsAuditParams,
  GetApiV1HrmsReportsAnalyticsLibraryParams,
  GetApiV1HrmsReportsAnalyticsReportsRefRunParams,
  GetApiV1HrmsReportsAnalyticsSchedulesParams,
  PostApiV1HrmsReportsAnalyticsChartsBody,
  PostApiV1HrmsReportsAnalyticsDashboardsBody,
  PostApiV1HrmsReportsAnalyticsPreviewBody,
  PostApiV1HrmsReportsAnalyticsReportsBody,
  PostApiV1HrmsReportsAnalyticsSchedulesBody,
  PutApiV1HrmsReportsAnalyticsDashboardsIdBody,
  PutApiV1HrmsReportsAnalyticsReportsIdBody,
  PutApiV1HrmsReportsAnalyticsReportsIdRenameBody,
  PutApiV1HrmsReportsAnalyticsReportsIdShareBody,
  PutApiV1HrmsReportsAnalyticsReportsIdShareDecisionBody,
  PutApiV1HrmsReportsAnalyticsSettingsBody,
} from '@/domain/types/models/api.schemas'
import { NextFunction, Request, Response } from 'express'
import * as ra from '@/application/useCase/hrms/reportsAnalyticsUseCase'
import { reportScheduleRunNowUseCase, reportSchedulesRunUseCase } from '@/application/useCase/hrms/reportScheduleRunUseCase'
import { MySqlReportScheduleRunRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlReportScheduleRunRepository'
import { MySqlHrNotificationRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlHrNotificationRepository'
import { sendReportMail } from '@/application/utils/common/expiryReminderMailer'
import { queryNumber, runLeaveUseCase } from './leaveDeps'

// a request whose body and query are typed by the handler (helpers read any of them)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type TAnyReq = Request<ParamsDictionary, any, any, any>

const actorOf = (req: TAnyReq) => Number(req.user?.employee_id)
const idOf = (req: TAnyReq) => Number(req.params.id)
const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : undefined)
const dayOf = (value: unknown) => {
  const v = text(value)
  return v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined
}
const pageOf = (req: TAnyReq, fallback = 10) => ({ page: Math.max(queryNumber(req.query.page) ?? 1, 1), pageSize: Math.min(queryNumber(req.query.pageSize) ?? fallback, 100) })

const handle =
  <B = unknown, Q = ParsedQs>(work: (req: Request<ParamsDictionary, unknown, B, Q>, t: Parameters<Parameters<typeof runLeaveUseCase>[2]>[0]) => Promise<unknown>) =>
  (req: Request<ParamsDictionary, unknown, B, Q>, res: Response, next: NextFunction) =>
    runLeaveUseCase(res, next, (t) => work(req, t))

export const raCatalog = handle((_req, t) => ra.reportCatalogUseCase(t))
export const raOverview = handle((_req, t) => ra.reportOverviewUseCase(t))
export const raLibrary = handle<unknown, GetApiV1HrmsReportsAnalyticsLibraryParams>((req, t) => ra.reportLibraryUseCase({ module: text(req.query.module), q: text(req.query.q), ...pageOf(req) }, t))
export const raPreview = handle<PostApiV1HrmsReportsAnalyticsPreviewBody, ParsedQs>((req, t) => ra.reportPreviewUseCase(req.body, t))
export const raChart = handle<PostApiV1HrmsReportsAnalyticsChartsBody, ParsedQs>((req) => ra.reportChartUseCase(req.body))

export const raReportCreate = handle<PostApiV1HrmsReportsAnalyticsReportsBody, ParsedQs>((req, t) => ra.reportCreateUseCase(req.body, actorOf(req), t))
export const raReportUpdate = handle<PutApiV1HrmsReportsAnalyticsReportsIdBody, ParsedQs>((req, t) => ra.reportUpdateUseCase(idOf(req), req.body, actorOf(req), t))
export const raReportRename = handle<PutApiV1HrmsReportsAnalyticsReportsIdRenameBody, ParsedQs>((req, t) => ra.reportRenameUseCase(idOf(req), req.body.name, actorOf(req), t))
export const raReportDuplicate = handle((req, t) => ra.reportDuplicateUseCase(String(req.params.ref), actorOf(req), t))
export const raReportDelete = handle((req, t) => ra.reportDeleteUseCase(idOf(req), actorOf(req), t))
export const raReportShare = handle<PutApiV1HrmsReportsAnalyticsReportsIdShareBody, ParsedQs>((req, t) => ra.reportShareUseCase(idOf(req), req.body.employee_ids, actorOf(req), t))
export const raReportShareDecision = handle<PutApiV1HrmsReportsAnalyticsReportsIdShareDecisionBody, ParsedQs>((req, t) => ra.reportShareDecisionUseCase(idOf(req), req.body.decision, actorOf(req), t))
export const raSharedWithMe = handle((req, t) => ra.reportsSharedWithMeUseCase(actorOf(req), t))

/** `export=true` returns every row (up to 20000) for the CSV download */
export const raReportRun = handle<unknown, GetApiV1HrmsReportsAnalyticsReportsRefRunParams>((req, t) => {
  const exporting = String(req.query.export) === 'true' || String(req.query.export) === '1'
  return ra.reportRunUseCase(
    String(req.params.ref),
    { q: text(req.query.q), ...pageOf(req), sort_by: text(req.query.sort_by), sort_dir: text(req.query.sort_dir), exporting },
    actorOf(req),
    t,
  )
})

export const raSchedules = handle<unknown, GetApiV1HrmsReportsAnalyticsSchedulesParams>((req, t) => ra.reportSchedulesUseCase({ q: text(req.query.q), status: text(req.query.status), ...pageOf(req) }, t))
const scheduleRunDeps = { scheduleRepo: MySqlReportScheduleRunRepository, notificationRepo: MySqlHrNotificationRepository, sendMail: sendReportMail }
/** runs every schedule that is due now (the daily job does the same once it is switched on) */
export const raSchedulesRun = handle((req, t) => reportSchedulesRunUseCase(scheduleRunDeps, t, undefined, actorOf(req)))
/** sends one schedule now */
export const raScheduleRunNow = handle((req, t) => reportScheduleRunNowUseCase(scheduleRunDeps, idOf(req), t, undefined, actorOf(req)))
export const raScheduleCreate = handle<PostApiV1HrmsReportsAnalyticsSchedulesBody, ParsedQs>((req, t) => ra.reportScheduleCreateUseCase(req.body, actorOf(req), t))
export const raScheduleCancel = handle((req, t) => ra.reportScheduleCancelUseCase(idOf(req), actorOf(req), t))
export const raScheduleDelete = handle((req, t) => ra.reportScheduleDeleteUseCase(idOf(req), actorOf(req), t))

export const raDashboards = handle((_req, t) => ra.dashboardsListUseCase(t))
export const raDashboardGet = handle((req, t) => ra.dashboardGetUseCase(String(req.params.ref), t))
export const raDashboardCreate = handle<PostApiV1HrmsReportsAnalyticsDashboardsBody, ParsedQs>((req, t) => ra.dashboardCreateUseCase(req.body, actorOf(req), t))
export const raDashboardUpdate = handle<PutApiV1HrmsReportsAnalyticsDashboardsIdBody, ParsedQs>((req, t) => ra.dashboardUpdateUseCase(idOf(req), req.body, actorOf(req), t))
export const raDashboardDuplicate = handle((req, t) => ra.dashboardDuplicateUseCase(String(req.params.ref), actorOf(req), t))
export const raDashboardDelete = handle((req, t) => ra.dashboardDeleteUseCase(idOf(req), actorOf(req), t))

export const raSettings = handle((_req, t) => ra.reportSettingsUseCase(t))
export const raSettingsSave = handle<PutApiV1HrmsReportsAnalyticsSettingsBody, ParsedQs>((req, t) => ra.reportSettingsSaveUseCase(req.body, actorOf(req), t))
export const raAudit = handle<unknown, GetApiV1HrmsReportsAnalyticsAuditParams>((req, t) => ra.reportAuditUseCase({ action: text(req.query.action), q: text(req.query.q), from: dayOf(req.query.from), to: dayOf(req.query.to), ...pageOf(req, 20) }, t))
