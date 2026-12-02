import { Transaction } from 'sequelize'
import dayjs from 'dayjs'
import {
  mySqlPublicHolidayRepoPort,
  TPublicHolidayListQuery,
  TPublicHolidayValues,
} from '@/application/port/mysql/hrms/mySqlPublicHolidayRepoPort'
import { HolidaySetting } from '@/infrastructure/orm/sqlize/models/HolidaySetting'
import { holidayDisplayDate } from '@/application/useCase/master/holidaySettingUseCase'
import { badRequestError, notFoundError } from './leaveCommon'

/** Body of POST / PUT /hrms/leave/public-holidays */
export type TPublicHolidayBody = {
  name: string
  location_id?: number | null
  holiday_from: string
  holiday_to?: string | null
  is_recurring?: number
  move_to_next_working_day?: number
}

type TPublicHolidayRepo = mySqlPublicHolidayRepoPort<Transaction>

const toResponse = (holiday: HolidaySetting) => ({
  ...holiday.toJSON(),
  display_date: holidayDisplayDate(holiday),
  region: holiday.location?.name ?? 'All',
})

const toValues = async (input: TPublicHolidayBody, repo: TPublicHolidayRepo, transaction: Transaction): Promise<TPublicHolidayValues> => {
  const name = input.name?.trim()
  if (!name) throw badRequestError('Public holiday name is required')
  const from = dayjs(input.holiday_from)
  const to = input.holiday_to ? dayjs(input.holiday_to) : from
  if (!from.isValid() || !to.isValid()) throw badRequestError('Public holiday date is invalid')
  if (to.isBefore(from, 'day')) throw badRequestError('End date must not be before the start date')
  if (input.location_id && !(await repo.locationExists(input.location_id, transaction))) {
    throw badRequestError('Region not found')
  }
  return {
    name,
    year: from.year(),
    holiday_from: from.format('YYYY-MM-DD'),
    holiday_to: to.format('YYYY-MM-DD'),
    is_recurring: input.is_recurring ? 1 : 0,
    location_id: input.location_id ?? null,
    move_to_next_working_day: input.move_to_next_working_day === 0 ? 0 : 1,
  }
}

const ensureHoliday = async (id: number, repo: TPublicHolidayRepo, transaction: Transaction) => {
  const holiday = await repo.getSingle(id, transaction)
  if (!holiday) throw notFoundError('Public holiday', id)
  return holiday
}

export const publicHolidayListUseCase = async (query: TPublicHolidayListQuery, repo: TPublicHolidayRepo, transaction: Transaction) => {
  const result = await repo.list(query, transaction)
  return { count: result.count, rows: result.rows.map(toResponse) }
}

export const getPublicHolidayUseCase = async (id: number, repo: TPublicHolidayRepo, transaction: Transaction) =>
  toResponse(await ensureHoliday(id, repo, transaction))

export const publicHolidayCreateUseCase = async (input: TPublicHolidayBody, repo: TPublicHolidayRepo, transaction: Transaction) => {
  const holiday = await repo.create(await toValues(input, repo, transaction), transaction)
  return { success: true, id: holiday.id }
}

export const publicHolidayEditUseCase = async (id: number, input: TPublicHolidayBody, repo: TPublicHolidayRepo, transaction: Transaction) => {
  await ensureHoliday(id, repo, transaction)
  await repo.update(id, await toValues(input, repo, transaction), transaction)
  return { success: true }
}

/** Soft delete: the holiday stops counting in leave calculations */
export const publicHolidayDeleteUseCase = async (id: number, repo: TPublicHolidayRepo, transaction: Transaction) => {
  await ensureHoliday(id, repo, transaction)
  await repo.update(id, { is_active: 0 }, transaction)
  return { success: true }
}
