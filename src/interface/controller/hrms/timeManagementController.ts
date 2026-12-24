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
import { MySqlTimeManagementRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlTimeManagementRepository'
import { MySqlAttendanceReportRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlAttendanceReportRepository'
import { queryNumber, runLeaveUseCase } from './leaveDeps'

// a request whose body and query are typed by the handler (helpers read any of them)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type TAnyReq = Request<ParamsDictionary, any, any, any>

const timeDeps = { timeRepo: MySqlTimeManagementRepository }
const actorOf = (req: TAnyReq) => Number(req.user?.employee_id)
const idOf = (req: TAnyReq) => Number(req.params.id)
const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : undefined)

const handle =
  <B = unknown, Q = ParsedQs>(work: (req: Request<ParamsDictionary, unknown, B, Q>, t: Parameters<Parameters<typeof runLeaveUseCase>[2]>[0]) => Promise<unknown>) =>
  (req: Request<ParamsDictionary, unknown, B, Q>, res: Response, next: NextFunction) =>
    runLeaveUseCase(res, next, (t) => work(req, t))

export const myAttendance = handle<unknown, GetApiV1HrmsTimeMyAttendanceParams>((req, t) => time.myAttendanceUseCase(timeDeps, actorOf(req), { from: text(req.query.from), to: text(req.query.to) }, t))
export const myShifts = handle<unknown, GetApiV1HrmsTimeMyShiftsParams>((req, t) => time.myShiftsUseCase(timeDeps, actorOf(req), { from: text(req.query.from), to: text(req.query.to) }, t))
export const myToday = handle((req, t) => time.myTodayUseCase(timeDeps, actorOf(req), t))
export const clockIn = handle((req, t) => time.clockInUseCase(timeDeps, actorOf(req), t))
export const clockOut = handle((req, t) => time.clockOutUseCase(timeDeps, actorOf(req), t))
export const myRequests = handle((req, t) => time.myTimeRequestsUseCase(timeDeps, actorOf(req), t))
export const requestCreate = handle<PostApiV1HrmsTimeMyRequestsBody, ParsedQs>((req, t) => time.timeRequestCreateUseCase(timeDeps, req.body, actorOf(req), t))
export const requestWithdraw = handle((req, t) => time.timeRequestWithdrawUseCase(timeDeps, idOf(req), actorOf(req), t))
export const teamRequests = handle((req, t) => time.teamTimeRequestsUseCase(timeDeps, actorOf(req), t))
export const teamRequestDecision = handle<PutApiV1HrmsTimeTeamRequestsIdBody, ParsedQs>((req, t) => time.teamTimeRequestDecisionUseCase(timeDeps, idOf(req), req.body, actorOf(req), t))

export const shiftList = handle((_req, t) => time.shiftListUseCase(timeDeps, t))
export const shiftCreate = handle<PostApiV1HrmsTimeShiftsBody, ParsedQs>((req, t) => time.shiftSaveUseCase(timeDeps, null, req.body, actorOf(req), t))
export const shiftEdit = handle<PutApiV1HrmsTimeShiftsIdBody, ParsedQs>((req, t) => time.shiftSaveUseCase(timeDeps, idOf(req), req.body, actorOf(req), t))
export const shiftDelete = handle((req, t) => time.shiftDeleteUseCase(timeDeps, idOf(req), t))
export const rosterAssign = handle<PutApiV1HrmsTimeRosterBody, ParsedQs>((req, t) => time.rosterAssignUseCase(timeDeps, req.body, actorOf(req), t))
export const rosterClear = handle<PostApiV1HrmsTimeRosterClearBody, ParsedQs>((req, t) => time.rosterClearUseCase(timeDeps, req.body, t))
export const attendanceSave = handle<PutApiV1HrmsTimeAttendanceBody, ParsedQs>((req, t) => time.attendanceSaveUseCase(timeDeps, req.body, actorOf(req), t))
export const attendanceList = handle<unknown, GetApiV1HrmsTimeAttendanceParams>((req, t) =>
  time.attendanceListUseCase(timeDeps, 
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
  time.rosterListUseCase(timeDeps, 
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
export const timeSummary = handle((_req, t) => time.timeSummaryUseCase(timeDeps, t))

const reportDeps = { reportRepo: MySqlAttendanceReportRepository }
const reportFilter = (query: GetApiV1HrmsTimeReportsSummaryParams | GetApiV1HrmsTimeReportsTrendParams) => ({
  from: text(query.from),
  to: text(query.to),
  employee_id: queryNumber(query.employee_id),
  department_id: queryNumber(query.department_id),
})
export const attendanceSummaryReport = handle<unknown, GetApiV1HrmsTimeReportsSummaryParams>((req, t) =>
  attendanceReport.attendanceSummaryReportUseCase(
    reportDeps,
    { ...reportFilter(req.query), search: text(req.query.search), all: String(req.query.all) === '1', page: queryNumber(req.query.page) ?? 1, pageSize: queryNumber(req.query.pageSize) ?? 20 },
    t,
  ),
)
export const attendanceTrendReport = handle<unknown, GetApiV1HrmsTimeReportsTrendParams>((req, t) => attendanceReport.attendanceTrendReportUseCase(reportDeps, reportFilter(req.query), t))
