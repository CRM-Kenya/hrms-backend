import { HolidaySetting } from '@/infrastructure/orm/sqlize/models/HolidaySetting'

/** Stored values of one public holiday (B107 Leave Settings > Public Holidays) */
export type TPublicHolidayValues = Pick<
  HolidaySetting,
  'name' | 'year' | 'holiday_from' | 'holiday_to' | 'is_recurring' | 'location_id' | 'move_to_next_working_day'
>

export type TPublicHolidayListQuery = {
  page: number
  pageSize: number
  year?: number
  search?: string
}

export type mySqlPublicHolidayRepoPort<T> = {
  list: (query: TPublicHolidayListQuery, transaction: T) => Promise<{ count: number; rows: HolidaySetting[] }>
  getSingle: (id: number, transaction: T) => Promise<HolidaySetting | null>
  create: (values: TPublicHolidayValues, transaction: T) => Promise<HolidaySetting>
  update: (id: number, values: Partial<TPublicHolidayValues> & { is_active?: number }, transaction: T) => Promise<void>
  locationExists: (id: number, transaction: T) => Promise<boolean>
}
