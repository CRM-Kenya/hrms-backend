import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { QueryTypes, Transaction } from 'sequelize'
import dayjs from 'dayjs'
import { sequelize } from '../../sqlize'

/**
 * Working days (Mon–Thu + Sun, i.e. DAYOFWEEK not 6/7 as the old SQL did) in [start, end] minus holidays.
 * Computed once per request instead of once per employee row in SQL.
 * `from` may be later than `start` (employee join date). Window is capped at 100 days like the old SQL.
 */
export const countPayrollWorkingDays = (
  from: string,
  end: string,
  holidays: Set<string>,
): number => {
  let count = 0
  const last = dayjs(end)
  let d = dayjs(from)
  for (let i = 0; i < 100 && !d.isAfter(last, 'day'); i++) {
    const dow = d.day()
    if (dow !== 5 && dow !== 6 && !holidays.has(d.format('YYYY-MM-DD'))) count++
    d = d.add(1, 'day')
  }
  return count
}

export const fetchHolidaySet = async (
  start: string,
  end: string,
  transaction?: Transaction,
): Promise<Set<string>> => {
  const rows = (await sequelize.query(
    `SELECT DATE_FORMAT(holiday_from, '%Y-%m-%d') AS d FROM ${CRM_SCHEMA}.holidays_setting WHERE holiday_from BETWEEN ? AND ?`,
    { replacements: [start, end], transaction, type: QueryTypes.SELECT },
  )) as { d: string }[]
  return new Set(rows.map((r) => r.d))
}

