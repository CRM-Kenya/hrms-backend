import { Transaction } from 'sequelize'
import { mySqlWorkspaceRepoPort } from '@/application/port/mysql/hrms/mySqlWorkspaceRepoPort'
import { mySqlApprovalRequestRepoPort } from '@/application/port/mysql/hrms/mySqlApprovalRequestRepoPort'
import { badRequestError } from './employeeCommon'
import { forbiddenError } from './leaveCommon'
import { listMyPendingApprovals } from './approvalEngine'

export type TWorkspaceDeps = {
  workspaceRepo: mySqlWorkspaceRepoPort<Transaction>
  approvalRepo: mySqlApprovalRequestRepoPort<Transaction>
}

export type TWorkspaceScope = 'supervisor' | 'hod'

/** Every approval type an employee can be asked to decide, so the workspace can count what is waiting for them */
const APPROVAL_ENTITY_TYPES = [
  'leave_request',
  'leave_plans',
  'employee_contract_request',
  'employee_redeployment_request',
  'employee_confirmation_request',
  'employee_promotion',
  'exit_request',
  'hr_generated_letter',
  'hr_loan_request',
  'hr_loan_booking',
  'requisition_requests',
  'training_request',
  'training_participant',
]

const DAY = 24 * 60 * 60 * 1000
const iso = (d: Date) => d.toISOString().slice(0, 10)
const startOfToday = () => {
  const now = new Date()
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()))
}
const asDate = (value: unknown) => (value ? new Date(`${String(value).slice(0, 10)}T00:00:00Z`) : null)

/** Days from today to the next time this day and month comes round (0 = today); null if the date is missing */
export const daysUntilNext = (source: Date | null, today: Date) => {
  if (!source) return null
  const make = (year: number) => new Date(Date.UTC(year, source.getUTCMonth(), source.getUTCDate()))
  let next = make(today.getUTCFullYear())
  if (next < today) next = make(today.getUTCFullYear() + 1)
  return Math.round((next.getTime() - today.getTime()) / DAY)
}

/** Which workspaces the signed-in employee has: supervisors need direct reports, Heads of Department need a department */
export const workspaceRolesUseCase = async ({ workspaceRepo }: TWorkspaceDeps, actorId: number, transaction: Transaction) => {
  const [reports, departments] = await Promise.all([workspaceRepo.directReportIds(actorId, transaction), workspaceRepo.hodDepartments(actorId, transaction)])
  return { is_supervisor: reports.length > 0, direct_reports: reports.length, hod_departments: departments }
}

export const workspaceTeamUseCase = async (
  deps: TWorkspaceDeps,
  actorId: number,
  query: { scope: TWorkspaceScope; department_id?: number; days?: number },
  transaction: Transaction,
) => {
  const { workspaceRepo, approvalRepo } = deps
  const days = query.days ?? 30
  let departmentName: string | null = null
  let ids: number[]
  if (query.scope === 'hod') {
    const departments = await workspaceRepo.hodDepartments(actorId, transaction)
    if (!departments.length) throw forbiddenError('You are not the Head of any department')
    const department = query.department_id ? departments.find((d) => d.id === query.department_id) : departments[0]
    if (!department) throw forbiddenError('You are not the Head of this department')
    departmentName = department.name
    ids = (await workspaceRepo.departmentEmployeeIds(department.id, transaction)).filter((id) => id !== actorId)
  } else {
    ids = await workspaceRepo.directReportIds(actorId, transaction)
    if (!ids.length) throw forbiddenError('You have no direct reports')
  }
  if (query.department_id && query.scope !== 'hod') throw badRequestError('department_id is only for the HOD workspace')

  const today = startOfToday()
  const todayIso = iso(today)
  const weekIso = iso(new Date(today.getTime() + 7 * DAY))
  const [members, leave, probation, exits, pending] = await Promise.all([
    workspaceRepo.members(ids, transaction),
    workspaceRepo.leaveBetween(ids, todayIso, weekIso, transaction),
    workspaceRepo.probation(ids, transaction),
    workspaceRepo.exits(ids, transaction),
    listMyPendingApprovals({ actorId, entityTypes: APPROVAL_ENTITY_TYPES, page: 1, pageSize: 1 }, approvalRepo, transaction),
  ])
  const byId = new Map(members.map((m) => [m.id, m]))
  const person = (id: number) => {
    const m = byId.get(id)
    return { id, code: m?.code ?? null, name: m?.employee_name ?? null }
  }

  const onLeaveToday = leave.filter((l) => String(l.from_date).slice(0, 10) <= todayIso && String(l.to_date).slice(0, 10) >= todayIso)
  const upcomingLeave = leave.filter((l) => String(l.from_date).slice(0, 10) > todayIso)
  const leaveOut = (l: (typeof leave)[number]) => ({
    ...person(l.emp_id),
    from_date: String(l.from_date).slice(0, 10),
    to_date: String(l.to_date).slice(0, 10),
    days: l.total_days,
    relief_officer: l.relief_officer_id ? { ...person(l.relief_officer_id), name: byId.get(l.relief_officer_id)?.employee_name ?? null } : null,
  })

  const birthdays = members
    .map((m) => ({ m, in_days: daysUntilNext(asDate(m.emp_per_dob), today) }))
    .filter((x): x is { m: typeof x.m; in_days: number } => x.in_days !== null && x.in_days <= days)
    .sort((a, b) => a.in_days - b.in_days)
    .map(({ m, in_days }) => ({ ...person(m.id), date: String(m.emp_per_dob).slice(0, 10), in_days }))
  const anniversaries = members
    .map((m) => ({ m, joined: asDate(m.emp_join_date) }))
    .map(({ m, joined }) => ({ m, joined, in_days: daysUntilNext(joined, today) }))
    .filter((x): x is { m: typeof x.m; joined: Date; in_days: number } => x.joined !== null && x.in_days !== null && x.in_days <= days && x.joined < today)
    .sort((a, b) => a.in_days - b.in_days)
    .map(({ m, joined, in_days }) => {
      // the anniversary that is coming up: this year's date if it is still ahead, otherwise next year's
      const years = new Date(Date.UTC(today.getUTCFullYear(), joined.getUTCMonth(), joined.getUTCDate())) < today ? today.getUTCFullYear() + 1 - joined.getUTCFullYear() : today.getUTCFullYear() - joined.getUTCFullYear()
      return { ...person(m.id), date: iso(joined), in_days, years }
    })

  return {
    scope: query.scope,
    department: departmentName,
    headcount: members.length,
    pending_approvals: pending.count,
    members: members.map((m) => ({
      id: m.id,
      code: m.code,
      name: m.employee_name,
      designation: m.empDesignation?.name ?? null,
      department: m.empDepartment?.name ?? null,
      join_date: m.emp_join_date ? iso(asDate(m.emp_join_date) as Date) : null,
    })),
    on_leave_today: onLeaveToday.map(leaveOut),
    upcoming_leave: upcomingLeave.map(leaveOut),
    birthdays,
    anniversaries,
    probation: probation.map((p) => ({
      ...person(p.employee_id),
      status: p.status,
      due_date: String(p.extended_due_date ?? p.due_date).slice(0, 10),
      days_left: Math.round(((asDate(p.extended_due_date ?? p.due_date) as Date).getTime() - today.getTime()) / DAY),
    })),
    exits: exits.map((e) => ({ ...person(e.employee_id), status: e.status, last_working_day: String(e.last_working_day).slice(0, 10) })),
  }
}
