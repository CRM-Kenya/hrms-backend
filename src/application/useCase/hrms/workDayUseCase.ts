import { Transaction } from 'sequelize'
import { mySqlWorkDayRepoPort, TWorkDayTarget } from '@/application/port/mysql/hrms/mySqlWorkDayRepoPort'
import { assertOrganizationInScope, chooseOrganization, currentOrgScope } from '@/infrastructure/orm/sqlize/orgScope'
import { HttpError } from '@/infrastructure/configs/commonDomains/httpError'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'

export const WEEK_DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as const
export type TWeekDay = (typeof WEEK_DAYS)[number]
export type TWorkDays = Record<TWeekDay, 0 | 1>

/** Monday to Friday: what a department or pay grade without a saved row works */
export const DEFAULT_WORK_DAYS: TWorkDays = {
  monday: 1, tuesday: 1, wednesday: 1, thursday: 1, friday: 1, saturday: 0, sunday: 0,
}

const daysOf = (row?: Partial<Record<TWeekDay, number>> | null): TWorkDays =>
  Object.fromEntries(
    WEEK_DAYS.map((day) => [day, row ? (Number(row[day]) === 1 ? 1 : 0) : DEFAULT_WORK_DAYS[day]]),
  ) as TWorkDays

export const workDayListUseCase = async (
  query: { target_type: TWorkDayTarget; search?: string; organization_id?: number | null },
  repo: mySqlWorkDayRepoPort<Transaction>,
  transaction: Transaction,
) => {
  // reading needs no choice: the asked organization, the admin's only one, or the shared rows
  const asked = Number(query.organization_id) || null
  assertOrganizationInScope(asked)
  const scope = currentOrgScope()
  const organizationId = asked ?? (scope?.organizationIds.length === 1 ? scope.organizationIds[0]! : null)
  const [targets, rows] = await Promise.all([
    repo.listTargets(query.target_type, transaction),
    repo.listRows(query.target_type, organizationId, transaction),
  ])
  // the organization's own row wins over the shared one
  const byTarget = new Map<number, (typeof rows)[number]>()
  for (const r of rows) if (!byTarget.has(Number(r.target_id)) || r.organization_id) byTarget.set(Number(r.target_id), r)
  const search = query.search?.trim().toLowerCase()
  const items = targets
    .filter((t) => !search || t.name.toLowerCase().includes(search))
    .map((t) => ({ target_id: t.id, name: t.name, ...daysOf(byTarget.get(t.id)) }))
  return { target_type: query.target_type, organization_id: organizationId, count: items.length, rows: items }
}

export const workDaySaveUseCase = async (
  input: { target_type: TWorkDayTarget; organization_id?: number | null; items: ({ target_id: number } & Partial<TWorkDays>)[] },
  employeeId: number | undefined,
  repo: mySqlWorkDayRepoPort<Transaction>,
  transaction: Transaction,
) => {
  const organizationId = chooseOrganization(input.organization_id)
  const known = new Set((await repo.listTargets(input.target_type, transaction)).map((t) => t.id))
  const unknown = input.items.filter((i) => !known.has(Number(i.target_id)))
  if (unknown.length) {
    throw new HttpError({
      statusCode: StatusCodes.BAD_REQUEST,
      message: { tag: `Unknown ${input.target_type}: ${unknown.map((u) => u.target_id).join(', ')}` },
    })
  }
  for (const item of input.items) {
    if (!WEEK_DAYS.some((day) => Number(item[day]) === 1)) {
      throw new HttpError({
        statusCode: StatusCodes.BAD_REQUEST,
        message: { tag: `At least one working day is needed (${input.target_type} ${item.target_id})` },
      })
    }
    await repo.upsert(input.target_type, Number(item.target_id), organizationId, daysOf(item), employeeId, transaction)
  }
  return { saved: input.items.length }
}
