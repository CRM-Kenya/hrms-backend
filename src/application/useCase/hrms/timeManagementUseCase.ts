import { Op, Transaction, WhereOptions } from 'sequelize'
import dayjs from 'dayjs'
import { chooseOrganization } from '@/infrastructure/orm/sqlize/orgScope'
import { badRequestError, conflictError, notFoundError } from '@/application/useCase/hrms/employeeCommon'
import { peopleByIds } from '@/application/useCase/hrms/disciplinaryShared'
import type { HrShift } from '@/infrastructure/orm/sqlize/models/HrShift'
import type { HrShiftAssignment } from '@/infrastructure/orm/sqlize/models/HrShiftAssignment'
import type { HrAttendance } from '@/infrastructure/orm/sqlize/models/HrAttendance'
import type { HrTimeRequest } from '@/infrastructure/orm/sqlize/models/HrTimeRequest'
import { mySqlTimeManagementDataRepository as timeManagementData } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlTimeManagementDataRepository'

const DAY = 'YYYY-MM-DD'
const hhmm = (value?: string | null) => (value ? value.slice(0, 5) : null)
const clock = (value?: Date | null) => (value ? dayjs(value).format('HH:mm') : null)
const minutesOfDay = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5))
const asTime = (value: string) => `${value}:00`

/** the range a screen asks for, with defaults and a cap so one call cannot read the whole table */
const range = (from: string | undefined, to: string | undefined, defaults: { back: number; ahead: number }, maxDays = 400) => {
  const start = from ?? dayjs().subtract(defaults.back, 'day').format(DAY)
  const end = to ?? dayjs().add(defaults.ahead, 'day').format(DAY)
  if (dayjs(end).isBefore(dayjs(start), 'day')) throw badRequestError('The end date is before the start date')
  if (dayjs(end).diff(dayjs(start), 'day') > maxDays) throw badRequestError(`Choose a period of at most ${maxDays} days`)
  return { start, end }
}

/* --------------------------------- shifts ---------------------------------- */

type TShiftRow = HrShift & { created_at?: Date }
const shiftView = (s: TShiftRow) => ({
  id: s.id,
  name: s.name,
  start_time: hhmm(s.start_time),
  end_time: hhmm(s.end_time),
  grace_minutes: s.grace_minutes,
  location: s.location,
  is_active: Boolean(s.is_active),
  organization_id: s.organization_id ?? null,
})

const assignmentView = (a: HrShiftAssignment) => ({
  id: a.id,
  date: a.work_date,
  shift_id: a.shift_id,
  name: a.shift?.name ?? '',
  start_time: hhmm(a.shift?.start_time),
  end_time: hhmm(a.shift?.end_time),
  location: a.shift?.location ?? null,
})

const shiftOn = (employeeId: number, date: string, transaction: Transaction) =>
  timeManagementData.hrShiftAssignment.findOne({ where: { employee_id: employeeId, work_date: date }, include: [{ model: timeManagementData.hrShift, as: 'shift' }], transaction })

/* ------------------------------ Self Service ------------------------------- */

const attendanceView = (r: HrAttendance) => ({
  id: r.id,
  date: r.work_date,
  clock_in: clock(r.clock_in),
  clock_out: clock(r.clock_out),
  worked_minutes: r.worked_minutes,
  status: r.status,
  source: r.source,
})

export const myAttendanceUseCase = async (employeeId: number, query: { from?: string; to?: string }, transaction: Transaction) => {
  const { start, end } = range(query.from, query.to, { back: 90, ahead: 0 })
  const rows = await timeManagementData.hrAttendance.findAll({
    where: { employee_id: employeeId, work_date: { [Op.between]: [start, end] } },
    order: [['work_date', 'DESC']],
    transaction,
  })
  return rows.map(attendanceView)
}

export const myShiftsUseCase = async (employeeId: number, query: { from?: string; to?: string }, transaction: Transaction) => {
  const { start, end } = range(query.from, query.to, { back: 30, ahead: 90 })
  const rows = await timeManagementData.hrShiftAssignment.findAll({
    where: { employee_id: employeeId, work_date: { [Op.between]: [start, end] } },
    include: [{ model: timeManagementData.hrShift, as: 'shift' }],
    order: [['work_date', 'ASC']],
    transaction,
  })
  return rows.map(assignmentView)
}

/** What the Today tab needs: today's shift and the attendance so far */
export const myTodayUseCase = async (employeeId: number, transaction: Transaction) => {
  const date = dayjs().format(DAY)
  const [assignment, attendance] = await Promise.all([
    shiftOn(employeeId, date, transaction),
    timeManagementData.hrAttendance.findOne({ where: { employee_id: employeeId, work_date: date }, transaction }),
  ])
  return { date, shift: assignment ? assignmentView(assignment) : null, attendance: attendance ? attendanceView(attendance) : null }
}

export const clockInUseCase = async (employeeId: number, transaction: Transaction) => {
  const now = dayjs()
  const date = now.format(DAY)
  const existing = await timeManagementData.hrAttendance.findOne({ where: { employee_id: employeeId, work_date: date }, transaction })
  if (existing?.clock_in) throw conflictError('You have already clocked in today')
  const assignment = await shiftOn(employeeId, date, transaction)
  const late = assignment?.shift && now.hour() * 60 + now.minute() > minutesOfDay(assignment.shift.start_time) + assignment.shift.grace_minutes
  const status = late ? ('late' as const) : ('on_time' as const)
  if (existing) await existing.update({ clock_in: now.toDate(), status, source: 'self', updated_by: employeeId }, { transaction })
  else await timeManagementData.hrAttendance.create({ employee_id: employeeId, work_date: date, clock_in: now.toDate(), status, source: 'self', created_by: employeeId } as never, { transaction })
  return { success: true, clock_in: now.format('HH:mm'), status }
}

export const clockOutUseCase = async (employeeId: number, transaction: Transaction) => {
  const now = dayjs()
  const record = await timeManagementData.hrAttendance.findOne({ where: { employee_id: employeeId, work_date: now.format(DAY) }, transaction })
  if (!record?.clock_in) throw badRequestError('You have not clocked in today')
  if (record.clock_out) throw conflictError('You have already clocked out today')
  const worked = Math.max(0, now.diff(dayjs(record.clock_in), 'minute'))
  await record.update({ clock_out: now.toDate(), worked_minutes: worked, updated_by: employeeId }, { transaction })
  return { success: true, clock_out: now.format('HH:mm'), worked_minutes: worked }
}

type TRequestRow = HrTimeRequest & { created_at?: Date }

const requestView = (r: TRequestRow, people: Awaited<ReturnType<typeof peopleByIds>>) => ({
  id: r.id,
  type: r.request_type,
  date: r.request_date,
  expected_time: hhmm(r.expected_time),
  reason: r.reason,
  status: r.status,
  decision_comment: r.decision_comment,
  decided_at: r.decided_at,
  created_at: r.created_at ?? null,
  employee_name: people.get(r.employee_id)?.employee_name ?? '',
  approver_name: people.get(r.approver_id)?.employee_name ?? '',
})

export const myTimeRequestsUseCase = async (employeeId: number, transaction: Transaction) => {
  const rows = await timeManagementData.hrTimeRequest.findAll({ where: { employee_id: employeeId }, order: [['id', 'DESC']], transaction })
  const people = await peopleByIds(rows.flatMap((r) => [r.employee_id, r.approver_id]), transaction)
  return rows.map((r) => requestView(r, people))
}

export type TTimeRequestInput = { type: 'lateness' | 'absence'; date: string; expected_time?: string | null; reason: string }

/** Goes to the employee's direct supervisor */
export const timeRequestCreateUseCase = async (input: TTimeRequestInput, employeeId: number, transaction: Transaction) => {
  const employee = await timeManagementData.employee.findByPk(employeeId, { attributes: ['id', 'is_active', 'emp_direct_supervisor_name_id'], transaction })
  if (!employee || !employee.is_active) throw badRequestError('Your employee record is not active')
  if (!employee.emp_direct_supervisor_name_id) throw badRequestError('You have no direct supervisor to send this to. Please contact HR')
  if (dayjs(input.date).isBefore(dayjs().subtract(7, 'day'), 'day')) throw badRequestError('A request can only be for the last 7 days or later')
  if (input.type === 'lateness' && !input.expected_time) throw badRequestError('Enter the time you will arrive')
  const reason = input.reason.trim()
  if (!reason) throw badRequestError('Enter a reason')
  if (await timeManagementData.hrTimeRequest.count({ where: { employee_id: employeeId, request_type: input.type, request_date: input.date, status: 'pending' }, transaction })) {
    throw conflictError('You already have a request of this type waiting for that day')
  }
  const created = await timeManagementData.hrTimeRequest.create(
    {
      employee_id: employeeId,
      approver_id: Number(employee.emp_direct_supervisor_name_id),
      request_type: input.type,
      request_date: input.date,
      expected_time: input.type === 'lateness' && input.expected_time ? asTime(input.expected_time) : null,
      reason,
      status: 'pending',
      created_by: employeeId,
    } as never,
    { transaction },
  )
  return { success: true, id: created.id }
}

export const timeRequestWithdrawUseCase = async (id: number, employeeId: number, transaction: Transaction) => {
  const request = await timeManagementData.hrTimeRequest.findOne({ where: { id, employee_id: employeeId }, transaction })
  if (!request) throw notFoundError('Request', id)
  if (request.status !== 'pending') throw conflictError('Only a request that is still waiting can be withdrawn')
  await request.update({ status: 'withdrawn', updated_by: employeeId }, { transaction })
  return { success: true }
}

/** Requests the signed-in employee decides as the direct supervisor */
export const teamTimeRequestsUseCase = async (approverId: number, transaction: Transaction) => {
  const rows = await timeManagementData.hrTimeRequest.findAll({ where: { approver_id: approverId }, order: [['id', 'DESC']], transaction })
  const people = await peopleByIds(rows.flatMap((r) => [r.employee_id, r.approver_id]), transaction)
  return rows.map((r) => requestView(r, people))
}

export const teamTimeRequestDecisionUseCase = async (
  id: number,
  input: { decision: 'approve' | 'decline'; comment?: string | null },
  approverId: number,
  transaction: Transaction,
) => {
  const request = await timeManagementData.hrTimeRequest.findOne({ where: { id, approver_id: approverId }, transaction })
  if (!request) throw notFoundError('Request', id)
  if (request.status !== 'pending') throw conflictError('This request has already been decided or withdrawn')
  const comment = input.comment?.trim() || null
  if (input.decision === 'decline' && !comment) throw badRequestError('Give a reason for declining the request')
  await request.update(
    { status: input.decision === 'approve' ? 'approved' : 'declined', decided_by: approverId, decided_at: new Date(), decision_comment: comment, updated_by: approverId },
    { transaction },
  )
  return { success: true, status: input.decision === 'approve' ? 'approved' : 'declined' }
}

/* ----------------------------------- HR ------------------------------------ */

export const shiftListUseCase = async (transaction: Transaction) =>
  (await timeManagementData.hrShift.findAll({ order: [['name', 'ASC']], transaction })).map(shiftView)

export type TShiftInput = { name: string; start_time: string; end_time: string; grace_minutes?: number; location?: string | null; is_active?: boolean; organization_id?: number | null }

export const shiftSaveUseCase = async (id: number | null, input: TShiftInput, actorId: number, transaction: Transaction) => {
  const name = input.name.trim()
  if (!name) throw badRequestError('Enter the shift name')
  if (input.start_time === input.end_time) throw badRequestError('The shift must start and end at different times')
  const shift = id ? await timeManagementData.hrShift.findByPk(id, { transaction }) : null
  if (id && !shift) throw notFoundError('Shift', id)
  // a shift belongs to one organization, chosen when it is made
  const organizationId = shift ? shift.organization_id : chooseOrganization(input.organization_id)
  const others = await timeManagementData.hrShift.findAll({ where: { ...(id ? { id: { [Op.ne]: id } } : {}), organization_id: organizationId }, attributes: ['name'], transaction })
  if (others.some((s) => s.name.trim().toLowerCase() === name.toLowerCase())) throw conflictError('A shift with this name already exists')
  const data = {
    name,
    start_time: asTime(input.start_time),
    end_time: asTime(input.end_time),
    grace_minutes: input.grace_minutes ?? 0,
    location: input.location?.trim() || null,
    is_active: input.is_active === false ? 0 : 1,
  }
  if (shift) {
    await shift.update({ ...data, updated_by: actorId }, { transaction })
    return { id }
  }
  const created = await timeManagementData.hrShift.create({ ...data, organization_id: organizationId, created_by: actorId } as never, { transaction })
  return { id: created.id }
}

export const shiftDeleteUseCase = async (id: number, transaction: Transaction) => {
  const shift = await timeManagementData.hrShift.findByPk(id, { transaction })
  if (!shift) throw notFoundError('Shift', id)
  if (await timeManagementData.hrShiftAssignment.count({ where: { shift_id: id, work_date: { [Op.gte]: dayjs().format(DAY) } }, transaction })) {
    throw conflictError('Employees are rostered on this shift from today. Clear the roster first')
  }
  await timeManagementData.hrShiftAssignment.destroy({ where: { shift_id: id }, transaction })
  await shift.destroy({ transaction })
  return { success: true }
}

export type TRosterInput = { employee_ids: number[]; shift_id?: number; from: string; to: string; weekdays?: number[] }

const rosterDays = (input: TRosterInput) => {
  if (dayjs(input.to).isBefore(dayjs(input.from), 'day')) throw badRequestError('The end date is before the start date')
  if (dayjs(input.to).diff(dayjs(input.from), 'day') > 62) throw badRequestError('Roster at most 63 days at a time')
  const days: string[] = []
  for (let day = dayjs(input.from); !day.isAfter(dayjs(input.to), 'day'); day = day.add(1, 'day')) {
    if (!input.weekdays?.length || input.weekdays.includes(day.day())) days.push(day.format(DAY))
  }
  if (!days.length) throw badRequestError('No day in this period matches the chosen weekdays')
  return days
}

export const rosterAssignUseCase = async (input: TRosterInput, actorId: number, transaction: Transaction) => {
  const shift = input.shift_id ? await timeManagementData.hrShift.findOne({ where: { id: input.shift_id, is_active: 1 }, transaction }) : null
  if (!shift) throw badRequestError('Choose an active shift')
  const employeeIds = [...new Set(input.employee_ids)]
  const found = await timeManagementData.employee.count({ where: { id: { [Op.in]: employeeIds }, is_active: 1 }, transaction })
  if (found !== employeeIds.length) throw badRequestError('One or more employees were not found or have exited')
  // a shift of one organization is for the employees of that organization
  if (shift.organization_id && (await timeManagementData.employee.count({ where: { id: { [Op.in]: employeeIds }, is_active: 1, emp_doc_sponsor_id: shift.organization_id }, transaction })) !== employeeIds.length)
    throw badRequestError('Some employees belong to another organization than the shift')
  const days = rosterDays(input)
  await timeManagementData.hrShiftAssignment.destroy({ where: { employee_id: { [Op.in]: employeeIds }, work_date: { [Op.in]: days } }, transaction })
  await timeManagementData.hrShiftAssignment.bulkCreate(
    employeeIds.flatMap((employee_id) => days.map((work_date) => ({ employee_id, work_date, shift_id: shift.id, created_by: actorId }))) as never[],
    { transaction },
  )
  return { success: true, assigned: employeeIds.length * days.length }
}

export const rosterClearUseCase = async (input: TRosterInput, transaction: Transaction) => {
  const days = rosterDays(input)
  const removed = await timeManagementData.hrShiftAssignment.destroy({
    where: { employee_id: { [Op.in]: [...new Set(input.employee_ids)] }, work_date: { [Op.in]: days } },
    transaction,
  })
  return { success: true, removed }
}

export type TAttendanceInput = { employee_id: number; work_date: string; status?: 'on_time' | 'late' | 'absent'; clock_in?: string | null; clock_out?: string | null }

/** HR records or corrects one day of attendance (absent, or the clock times) */
export const attendanceSaveUseCase = async (input: TAttendanceInput, actorId: number, transaction: Transaction) => {
  const employee = await timeManagementData.employee.findByPk(input.employee_id, { attributes: ['id', 'is_active'], transaction })
  if (!employee) throw badRequestError('Employee not found')
  const at = (time: string) => dayjs(`${input.work_date} ${time}`).toDate()
  const absent = input.status === 'absent'
  if (absent && (input.clock_in || input.clock_out)) throw badRequestError('An absent day has no clock times')
  if (!absent && !input.clock_in) throw badRequestError('Enter the clock-in time, or mark the day absent')
  if (input.clock_out && input.clock_in && input.clock_out < input.clock_in) throw badRequestError('Clock-out is before clock-in')
  let status: 'on_time' | 'late' | 'absent' = input.status ?? 'on_time'
  if (!absent && !input.status) {
    const assignment = await shiftOn(input.employee_id, input.work_date, transaction)
    if (assignment?.shift && minutesOfDay(input.clock_in as string) > minutesOfDay(assignment.shift.start_time) + assignment.shift.grace_minutes) status = 'late'
  }
  const data = {
    clock_in: absent || !input.clock_in ? null : at(input.clock_in),
    clock_out: absent || !input.clock_out ? null : at(input.clock_out),
    worked_minutes: !absent && input.clock_in && input.clock_out ? Math.max(0, minutesOfDay(input.clock_out) - minutesOfDay(input.clock_in)) : 0,
    status,
    source: 'hr' as const,
  }
  const existing = await timeManagementData.hrAttendance.findOne({ where: { employee_id: input.employee_id, work_date: input.work_date }, transaction })
  if (existing) await existing.update({ ...data, updated_by: actorId }, { transaction })
  else await timeManagementData.hrAttendance.create({ employee_id: input.employee_id, work_date: input.work_date, ...data, created_by: actorId } as never, { transaction })
  return { success: true, status }
}

export const attendanceListUseCase = async (
  query: { from?: string; to?: string; employee_id?: number; status?: string; page: number; pageSize: number },
  transaction: Transaction,
) => {
  const { start, end } = range(query.from, query.to, { back: 30, ahead: 0 })
  const and: WhereOptions[] = [{ work_date: { [Op.between]: [start, end] } }]
  if (query.employee_id) and.push({ employee_id: query.employee_id })
  if (query.status) {
    if (!['on_time', 'late', 'absent'].includes(query.status)) throw badRequestError('status must be on_time, late or absent')
    and.push({ status: query.status })
  }
  const result = await timeManagementData.hrAttendance.findAndCountAll({
    where: { [Op.and]: and },
    order: [['work_date', 'DESC'], ['id', 'DESC']],
    offset: (query.page - 1) * query.pageSize,
    limit: query.pageSize,
    transaction,
  })
  const people = await peopleByIds(result.rows.map((r) => r.employee_id), transaction)
  return {
    count: result.count,
    rows: result.rows.map((r) => ({ ...attendanceView(r), employee: people.get(r.employee_id) ?? null })),
  }
}

/** Who is rostered on which shift in a period (HR view of the roster), at most 63 days */
export const rosterListUseCase = async (
  query: { from?: string; to?: string; employee_id?: number; shift_id?: number; page: number; pageSize: number },
  transaction: Transaction,
) => {
  const { start, end } = range(query.from, query.to, { back: 0, ahead: 13 }, 63)
  const and: WhereOptions[] = [{ work_date: { [Op.between]: [start, end] } }]
  if (query.employee_id) and.push({ employee_id: query.employee_id })
  if (query.shift_id) and.push({ shift_id: query.shift_id })
  const result = await timeManagementData.hrShiftAssignment.findAndCountAll({
    where: { [Op.and]: and },
    include: [{ model: timeManagementData.hrShift, as: 'shift' }],
    order: [['work_date', 'ASC'], ['id', 'ASC']],
    offset: (query.page - 1) * query.pageSize,
    limit: query.pageSize,
    transaction,
  })
  const people = await peopleByIds(result.rows.map((r) => r.employee_id), transaction)
  return {
    count: result.count,
    rows: result.rows.map((r) => ({ ...assignmentView(r), employee_id: r.employee_id, employee: people.get(r.employee_id) ?? null })),
  }
}

/** Today at a glance for the HR dashboard */
export const timeSummaryUseCase = async (transaction: Transaction) => {
  const date = dayjs().format(DAY)
  const [rostered, attendance, pendingRequests, shifts] = await Promise.all([
    timeManagementData.hrShiftAssignment.count({ where: { work_date: date }, transaction }),
    timeManagementData.hrAttendance.findAll({ where: { work_date: date }, attributes: ['employee_id', 'status', 'clock_in', 'clock_out'], transaction }),
    timeManagementData.hrTimeRequest.count({ where: { status: 'pending' }, transaction }),
    timeManagementData.hrShift.count({ where: { is_active: 1 }, transaction }),
  ])
  return {
    date,
    shifts,
    rostered_today: rostered,
    clocked_in: attendance.filter((a) => a.clock_in && a.status !== 'absent').length,
    still_working: attendance.filter((a) => a.clock_in && !a.clock_out && a.status !== 'absent').length,
    late: attendance.filter((a) => a.status === 'late').length,
    absent: attendance.filter((a) => a.status === 'absent').length,
    pending_requests: pendingRequests,
  }
}
