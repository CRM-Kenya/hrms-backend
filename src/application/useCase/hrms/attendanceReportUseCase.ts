import { Op, Transaction } from 'sequelize'
import dayjs from 'dayjs'
import { badRequestError } from '@/application/useCase/hrms/employeeCommon'
import { peopleByIds } from '@/application/useCase/hrms/disciplinaryShared'
import { mySqlTimeManagementDataRepository as timeData } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlTimeManagementDataRepository'

const DAY = 'YYYY-MM-DD'
const MAX_DAYS = 92
const MAX_EXPORT_ROWS = 5000

type TQuery = { from?: string; to?: string; employee_id?: number; department_id?: number; search?: string }

/** the period of a report: the last 30 days by default, at most 92 days, and never past today */
const period = (from?: string, to?: string) => {
  const today = dayjs().format(DAY)
  const start = from ?? dayjs().subtract(29, 'day').format(DAY)
  const end = to ?? today
  if (dayjs(end).isBefore(dayjs(start), 'day')) throw badRequestError('The end date is before the start date')
  if (dayjs(end).diff(dayjs(start), 'day') + 1 > MAX_DAYS) throw badRequestError(`Choose a period of at most ${MAX_DAYS} days`)
  return { start, end, last: end > today ? today : end }
}

type TCounts = { rostered: number; on_time: number; late: number; absent: number; no_record: number; worked_minutes: number; days_worked: number }
const empty = (): TCounts => ({ rostered: 0, on_time: 0, late: 0, absent: 0, no_record: 0, worked_minutes: 0, days_worked: 0 })
/** attended days over the days that are settled (a record exists, or the day is over); today and later days without a record are not counted yet */
const rate = (c: TCounts) => {
  const settled = c.on_time + c.late + c.absent + c.no_record
  return settled ? Math.round(((c.on_time + c.late) / settled) * 1000) / 10 : null
}

/**
 * Every rostered day in the period is one of: on time, late, absent, or no record (the day is over and nothing was recorded).
 * A day with attendance but no roster still counts as worked time and as on time or late, but not against the roster.
 */
const collect = async (query: TQuery, transaction: Transaction) => {
  const { start, end, last } = period(query.from, query.to)
  const dayFilter = { [Op.between]: [start, end] }
  const employeeFilter = query.employee_id ? { employee_id: query.employee_id } : {}
  const [roster, attendance] = await Promise.all([
    timeData.hrShiftAssignment.findAll({ where: { work_date: dayFilter, ...employeeFilter }, attributes: ['employee_id', 'work_date'], raw: true, transaction }),
    timeData.hrAttendance.findAll({ where: { work_date: dayFilter, ...employeeFilter }, attributes: ['employee_id', 'work_date', 'status', 'worked_minutes'], raw: true, transaction }),
  ])
  let ids = [...new Set([...roster.map((r) => r.employee_id), ...attendance.map((a) => a.employee_id)])]
  let people = await peopleByIds(ids, transaction)
  const search = query.search?.trim().toLowerCase()
  if (query.department_id || search) {
    const wantedDepartment = query.department_id
    const departmentOf = new Map<number, number | null>()
    if (wantedDepartment) {
      const rows = await timeData.employee.findAll({ where: { id: { [Op.in]: ids } }, attributes: ['id', 'emp_department_id'], raw: true, transaction })
      rows.forEach((r) => departmentOf.set(r.id, r.emp_department_id ?? null))
    }
    ids = ids.filter((id) => {
      const person = people.get(id)
      if (wantedDepartment && departmentOf.get(id) !== wantedDepartment) return false
      if (search && !`${person?.employee_name ?? ''} ${person?.code ?? ''}`.toLowerCase().includes(search)) return false
      return true
    })
    people = new Map([...people].filter(([id]) => ids.includes(id)))
  }
  const wanted = new Set(ids)
  const attendanceByKey = new Map(attendance.filter((a) => wanted.has(a.employee_id)).map((a) => [`${a.employee_id}|${a.work_date}`, a]))
  const perEmployee = new Map<number, TCounts>(ids.map((id) => [id, empty()]))
  const perDay = new Map<string, TCounts>()
  const dayCounts = (date: string) => {
    if (!perDay.has(date)) perDay.set(date, empty())
    return perDay.get(date) as TCounts
  }
  const apply = (target: TCounts, status: string | undefined, minutes: number, rostered: boolean, over: boolean) => {
    if (rostered) target.rostered += 1
    if (status === 'on_time') target.on_time += 1
    else if (status === 'late') target.late += 1
    else if (status === 'absent') target.absent += 1
    else if (rostered && over) target.no_record += 1
    if (status === 'on_time' || status === 'late') {
      target.worked_minutes += minutes
      if (minutes > 0) target.days_worked += 1
    }
  }
  const seen = new Set<string>()
  roster
    .filter((r) => wanted.has(r.employee_id))
    .forEach((r) => {
      const key = `${r.employee_id}|${r.work_date}`
      if (seen.has(key)) return
      seen.add(key)
      const a = attendanceByKey.get(key)
      const over = r.work_date <= last && r.work_date < dayjs().format(DAY)
      const minutes = Number(a?.worked_minutes ?? 0)
      apply(perEmployee.get(r.employee_id) as TCounts, a?.status, minutes, true, over)
      apply(dayCounts(r.work_date), a?.status, minutes, true, over)
    })
  attendanceByKey.forEach((a, key) => {
    if (seen.has(key)) return
    const minutes = Number(a.worked_minutes ?? 0)
    apply(perEmployee.get(a.employee_id) as TCounts, a.status, minutes, false, false)
    apply(dayCounts(a.work_date), a.status, minutes, false, false)
  })
  return { start, end, ids, people, perEmployee, perDay }
}

/** Attendance summary per employee: rostered days, on time, late, absent, days with no record, hours worked and the attendance rate */
export const attendanceSummaryReportUseCase = async (query: TQuery & { page: number; pageSize: number; all?: boolean }, transaction: Transaction) => {
  const { start, end, ids, people, perEmployee } = await collect(query, transaction)
  const total = empty()
  perEmployee.forEach((c) => (Object.keys(total) as (keyof TCounts)[]).forEach((k) => (total[k] += c[k])))
  const rows = ids
    .map((id) => {
      const c = perEmployee.get(id) as TCounts
      return { employee_id: id, employee: people.get(id) ?? null, ...c, worked_hours: Math.round((c.worked_minutes / 60) * 10) / 10, attendance_rate: rate(c) }
    })
    .sort((a, b) => b.late + b.absent + b.no_record - (a.late + a.absent + a.no_record) || (a.employee?.employee_name ?? '').localeCompare(b.employee?.employee_name ?? ''))
  const paged = query.all ? rows.slice(0, MAX_EXPORT_ROWS) : rows.slice((query.page - 1) * query.pageSize, query.page * query.pageSize)
  return {
    from: start,
    to: end,
    count: rows.length,
    totals: { ...total, worked_hours: Math.round((total.worked_minutes / 60) * 10) / 10, attendance_rate: rate(total), employees: rows.length },
    rows: paged,
  }
}

/** Attendance per day of the period: for the trend chart and the daily table */
export const attendanceTrendReportUseCase = async (query: TQuery, transaction: Transaction) => {
  const { start, end, perDay } = await collect(query, transaction)
  const days: { date: string; rostered: number; on_time: number; late: number; absent: number; no_record: number; attendance_rate: number | null }[] = []
  for (let d = dayjs(start); !d.isAfter(dayjs(end), 'day'); d = d.add(1, 'day')) {
    const date = d.format(DAY)
    const c = perDay.get(date) ?? empty()
    days.push({ date, rostered: c.rostered, on_time: c.on_time, late: c.late, absent: c.absent, no_record: c.no_record, attendance_rate: rate(c) })
  }
  return { from: start, to: end, days }
}
