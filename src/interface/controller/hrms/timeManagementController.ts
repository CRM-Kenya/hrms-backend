import { NextFunction, Request, Response } from 'express'
import * as time from '@/application/useCase/hrms/timeManagementUseCase'
import { queryNumber, runLeaveUseCase } from './leaveDeps'

const actorOf = (req: Request) => Number(req.user?.employee_id)
const idOf = (req: Request) => Number(req.params.id)
const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : undefined)

const handle =
  (work: (req: Request, t: Parameters<Parameters<typeof runLeaveUseCase>[2]>[0]) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) =>
    runLeaveUseCase(res, next, (t) => work(req, t))

export const myAttendance = handle((req, t) => time.myAttendanceUseCase(actorOf(req), { from: text(req.query.from), to: text(req.query.to) }, t))
export const myShifts = handle((req, t) => time.myShiftsUseCase(actorOf(req), { from: text(req.query.from), to: text(req.query.to) }, t))
export const myToday = handle((req, t) => time.myTodayUseCase(actorOf(req), t))
export const clockIn = handle((req, t) => time.clockInUseCase(actorOf(req), t))
export const clockOut = handle((req, t) => time.clockOutUseCase(actorOf(req), t))
export const myRequests = handle((req, t) => time.myTimeRequestsUseCase(actorOf(req), t))
export const requestCreate = handle((req, t) => time.timeRequestCreateUseCase(req.body, actorOf(req), t))
export const requestWithdraw = handle((req, t) => time.timeRequestWithdrawUseCase(idOf(req), actorOf(req), t))
export const teamRequests = handle((req, t) => time.teamTimeRequestsUseCase(actorOf(req), t))
export const teamRequestDecision = handle((req, t) => time.teamTimeRequestDecisionUseCase(idOf(req), req.body, actorOf(req), t))

export const shiftList = handle((_req, t) => time.shiftListUseCase(t))
export const shiftCreate = handle((req, t) => time.shiftSaveUseCase(null, req.body, actorOf(req), t))
export const shiftEdit = handle((req, t) => time.shiftSaveUseCase(idOf(req), req.body, actorOf(req), t))
export const shiftDelete = handle((req, t) => time.shiftDeleteUseCase(idOf(req), t))
export const rosterAssign = handle((req, t) => time.rosterAssignUseCase(req.body, actorOf(req), t))
export const rosterClear = handle((req, t) => time.rosterClearUseCase(req.body, t))
export const attendanceSave = handle((req, t) => time.attendanceSaveUseCase(req.body, actorOf(req), t))
export const attendanceList = handle((req, t) =>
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

export const rosterList = handle((req, t) =>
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
