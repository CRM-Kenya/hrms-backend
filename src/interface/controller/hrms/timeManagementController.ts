import { ParamsDictionary } from 'express-serve-static-core'
import { ParsedQs } from 'qs'
import {
  GetApiV1HrmsTimeAttendanceParams,
  GetApiV1HrmsTimeMyAttendanceParams,
  GetApiV1HrmsTimeMyShiftsParams,
  GetApiV1HrmsTimeReportsSummaryParams,
  GetApiV1HrmsTimeReportsTrendParams,
  GetApiV1HrmsTimeRosterParams,
  PostApiV1HrmsTimeMyRequestsBody,
  PostApiV1HrmsTimeRosterClearBody,
  PostApiV1HrmsTimeShiftsBody,
  PutApiV1HrmsTimeAttendanceBody,
  PutApiV1HrmsTimeRosterBody,
  PutApiV1HrmsTimeShiftsIdBody,
  PutApiV1HrmsTimeTeamRequestsIdBody,
} from '@/domain/types/models/api.schemas'
import { NextFunction, Request, Response } from 'express'
import * as time from '@/application/useCase/hrms/timeManagementUseCase'
import * as attendanceReport from '@/application/useCase/hrms/attendanceReportUseCase'
import { queryNumber, runLeaveUseCase } from './leaveDeps'

// a request whose body and query are typed by the handler (helpers read any of them)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type TAnyReq = Request<ParamsDictionary, any, any, any>

const actorOf = (req: TAnyReq) => Number(req.user?.employee_id)
const idOf = (req: TAnyReq) => Number(req.params.id)
const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : undefined)

const handle =
  <B = unknown, Q = ParsedQs>(work: (req: Request<ParamsDictionary, unknown, B, Q>, t: Parameters<Parameters<typeof runLeaveUseCase>[2]>[0]) => Promise<unknown>) =>
  (req: Request<ParamsDictionary, unknown, B, Q>, res: Response, next: NextFunction) =>
    runLeaveUseCase(res, next, (t) => work(req, t))

export const myAttendance = handle<unknown, GetApiV1HrmsTimeMyAttendanceParams>((req, t) => time.myAttendanceUseCase(actorOf(req), { from: text(req.query.from), to: text(req.query.to) }, t))
export const myShifts = handle<unknown, GetApiV1HrmsTimeMyShiftsParams>((req, t) => time.myShiftsUseCase(actorOf(req), { from: text(req.query.from), to: text(req.query.to) }, t))
export const myToday = handle((req, t) => time.myTodayUseCase(actorOf(req), t))
export const clockIn = handle((req, t) => time.clockInUseCase(actorOf(req), t))
export const clockOut = handle((req, t) => time.clockOutUseCase(actorOf(req), t))
export const myRequests = handle((req, t) => time.myTimeRequestsUseCase(actorOf(req), t))
export const requestCreate = handle<PostApiV1HrmsTimeMyRequestsBody, ParsedQs>((req, t) => time.timeRequestCreateUseCase(req.body, actorOf(req), t))
export const requestWithdraw = handle((req, t) => time.timeRequestWithdrawUseCase(idOf(req), actorOf(req), t))
export const teamRequests = handle((req, t) => time.teamTimeRequestsUseCase(actorOf(req), t))
export const teamRequestDecision = handle<PutApiV1HrmsTimeTeamRequestsIdBody, ParsedQs>((req, t) => time.teamTimeRequestDecisionUseCase(idOf(req), req.body, actorOf(req), t))

export const shiftList = handle((_req, t) => time.shiftListUseCase(t))
export const shiftCreate = handle<PostApiV1HrmsTimeShiftsBody, ParsedQs>((req, t) => time.shiftSaveUseCase(null, req.body, actorOf(req), t))
export const shiftEdit = handle<PutApiV1HrmsTimeShiftsIdBody, ParsedQs>((req, t) => time.shiftSaveUseCase(idOf(req), req.body, actorOf(req), t))
export const shiftDelete = handle((req, t) => time.shiftDeleteUseCase(idOf(req), t))
export const rosterAssign = handle<PutApiV1HrmsTimeRosterBody, ParsedQs>((req, t) => time.rosterAssignUseCase(req.body, actorOf(req), t))
export const rosterClear = handle<PostApiV1HrmsTimeRosterClearBody, ParsedQs>((req, t) => time.rosterClearUseCase(req.body, t))
export const attendanceSave = handle<PutApiV1HrmsTimeAttendanceBody, ParsedQs>((req, t) => time.attendanceSaveUseCase(req.body, actorOf(req), t))
export const attendanceList = handle<unknown, GetApiV1HrmsTimeAttendanceParams>((req, t) =>
  time.attendanceListUseCase(
    {
      from: text(req.query.from),
      to: text(req.query.to),
      employee_id: queryNumber(req.query.employee_id),
      status: text(req.query.status),
      page: queryNumber(req.query.page) ?? 1,
      pageSize: queryNumber(req.query.pageSize) ?? 20,
    },
    t,
  ),
)

export const rosterList = handle<unknown, GetApiV1HrmsTimeRosterParams>((req, t) =>
  time.rosterListUseCase(
    {
      from: text(req.query.from),
      to: text(req.query.to),
      employee_id: queryNumber(req.query.employee_id),
      shift_id: queryNumber(req.query.shift_id),
      page: queryNumber(req.query.page) ?? 1,
      pageSize: queryNumber(req.query.pageSize) ?? 50,
    },
    t,
  ),
)
export const timeSummary = handle((_req, t) => time.timeSummaryUseCase(t))

const reportFilter = (query: GetApiV1HrmsTimeReportsSummaryParams | GetApiV1HrmsTimeReportsTrendParams) => ({
  from: text(query.from),
  to: text(query.to),
  employee_id: queryNumber(query.employee_id),
  department_id: queryNumber(query.department_id),
})
export const attendanceSummaryReport = handle<unknown, GetApiV1HrmsTimeReportsSummaryParams>((req, t) =>
  attendanceReport.attendanceSummaryReportUseCase(
    { ...reportFilter(req.query), search: text(req.query.search), all: String(req.query.all) === '1', page: queryNumber(req.query.page) ?? 1, pageSize: queryNumber(req.query.pageSize) ?? 20 },
    t,
  ),
)
export const attendanceTrendReport = handle<unknown, GetApiV1HrmsTimeReportsTrendParams>((req, t) => attendanceReport.attendanceTrendReportUseCase(reportFilter(req.query), t))
