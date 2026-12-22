import dayjs from 'dayjs'

/**
 * Leave Calculation Utilities
 * Annual Leave Cycle: October 1st - September 30th
 * Annual Entitlement: 22 days
 */

/**
 * Get the current leave cycle dates
 * @param referenceDate - Date to determine the cycle (defaults to current date)
 * @returns Object with cycle_start and cycle_end dates
 */
export const getCurrentLeaveCycle = (referenceDate: Date = new Date()) => {
  const year = referenceDate.getFullYear()
  const month = referenceDate.getMonth() // 0-based (October = 9)

  // If current month is before October (0-9), cycle started last year
  // If current month is October or later (9-11), cycle started this year
  const cycleStartYear = month < 9 ? year - 1 : year

  const cycle_start = new Date(cycleStartYear, 9, 1) // October 1st
  const cycle_end = new Date(cycleStartYear + 1, 8, 30) // September 30th

  return { cycle_start, cycle_end }
}

/**
 * Calculate calendar days between two dates (inclusive)
 * @param startDate - Start date
 * @param endDate - End date
 * @returns Number of calendar days
 */
export const getCalendarDaysBetween = (
  startDate: Date,
  endDate: Date
): number => {
  const timeDiff = endDate.getTime() - startDate.getTime()
  const daysDiff = Math.ceil(timeDiff / (1000 * 60 * 60 * 24))
  return daysDiff + 1 // +1 to include both start and end dates
}

/**
 * Calculate pro-rated annual leave for mid-cycle joiners
 * Formula: (Calendar days from joining to cycle end / 365) * 22
 * 
 * @param joiningDate - Employee's joining date
 * @returns Pro-rated leave entitlement (rounded to 2 decimals)
 */
export const calculateProRatedLeave = (joiningDate: Date): number => {
  const { cycle_end } = getCurrentLeaveCycle(joiningDate)
  
  // If joining date is after cycle end, return 0 (shouldn't happen in normal flow)
  if (joiningDate > cycle_end) {
    return 0
  }

  // Calculate calendar days from joining date to end of current cycle
  const daysUntilCycleEnd = getCalendarDaysBetween(joiningDate, cycle_end)
  
  // Pro-rate: (days remaining / 365) * 22
  const proRatedDays = (daysUntilCycleEnd / 365) * 22
  
  // Round to 2 decimal places
  return Math.round(proRatedDays * 100) / 100
}

/**
 * Check if a date falls within the current leave cycle
 * @param date - Date to check
 * @returns Boolean indicating if date is in current cycle
 */
export const isInCurrentCycle = (date: Date): boolean => {
  const { cycle_start, cycle_end } = getCurrentLeaveCycle()
  return date >= cycle_start && date <= cycle_end
}

/**
 * Get next cycle start date (October 1st of next cycle)
 * @param referenceDate - Reference date (defaults to current date)
 * @returns Next cycle start date
 */
export const getNextCycleStartDate = (referenceDate: Date = new Date()): Date => {
  const { cycle_start } = getCurrentLeaveCycle(referenceDate)
  
  // Next cycle starts exactly 1 year after current cycle start
  const nextCycleStart = new Date(cycle_start)
  nextCycleStart.setFullYear(nextCycleStart.getFullYear() + 1)
  
  return nextCycleStart
}

/**
 * Calculate final settlement leave balance for employee leaving mid-cycle
 * Formula: Current balance + (Calendar days from cycle start to last working day / 365) * 22
 * 
 * @param currentBalance - Employee's current leave balance (carried forward from previous cycle)
 * @param lastWorkingDay - Employee's last working day
 * @returns Final settlement balance (rounded to 2 decimals)
 */
export const calculateFinalSettlementBalance = (
  currentBalance: number,
  lastWorkingDay: Date
): number => {
  const { cycle_start } = getCurrentLeaveCycle(lastWorkingDay)
  
  // If last working day is before cycle start, just return current balance
  if (lastWorkingDay < cycle_start) {
    return currentBalance
  }

  // Calculate calendar days from current cycle start to last working day
  const daysWorkedInCycle = getCalendarDaysBetween(cycle_start, lastWorkingDay)
  
  // Pro-rate for the days worked in current cycle: (days worked / 365) * 22
  const proRatedDays = (daysWorkedInCycle / 365) * 22
  
  // Final settlement = remaining balance + pro-rated days for current cycle
  const finalBalance = currentBalance + proRatedDays
  
  // Round to 2 decimal places
  return Math.round(finalBalance * 100) / 100
}



/* ================================================================================================
 * B107 Policy based leave calculations (pure functions, no database access)
 * ================================================================================================ */

const ISO_DATE = 'YYYY-MM-DD'

/** Rule violation of a leave application; use cases convert it to a 400 response */
export class LeaveRuleError extends Error {
  constructor(message: string) {
    super(message)
    Object.setPrototypeOf(this, new.target.prototype)
  }
}

export type TLeaveHoliday = {
  holiday_from: string
  holiday_to?: string | null
  is_recurring?: number | boolean | null
  location_id?: number | null
  /** a one-day holiday on a weekend is also observed on the next weekday */
  move_to_next_working_day?: number | boolean | null
}

export type TLeaveCalendar = {
  /** Day numbers of the weekend (0 = Sunday ... 6 = Saturday) */
  weekendDays: number[]
  holidays: TLeaveHoliday[]
  /** Region of the employee; holidays with another location_id are ignored */
  locationId?: number | null
}

export type TLeaveDayRules = {
  /** Policy: weekends count as leave days */
  countWeekends: boolean
  /** Policy: public holidays count as leave days */
  countHolidays: boolean
}

export const toIsoDate = (date: Date | string): string => dayjs(date).format(ISO_DATE)

const addDays = (date: string, days: number) => dayjs(date).add(days, 'day').format(ISO_DATE)

const monthDay = (date: string) => dayjs(date).format('MM-DD')

export const isWeekendDay = (date: string, calendar: TLeaveCalendar): boolean =>
  calendar.weekendDays.includes(dayjs(date).day())

/**
 * True when the date is the weekday a one-day holiday on a weekend moves to;
 * a recurring holiday is taken in the year of the checked date (and the year before, for a move over the year end).
 */
const observedWeekday = (from: string, date: string, holiday: TLeaveHoliday, calendar: TLeaveCalendar): boolean => {
  const candidates = holiday.is_recurring
    ? [0, -1].map((offset) => dayjs(from).year(dayjs(date).year() + offset).format(ISO_DATE))
    : [from]
  return candidates.some((day) => {
    if (!isWeekendDay(day, calendar)) return false
    let moved = addDays(day, 1)
    for (let i = 0; i < 7 && isWeekendDay(moved, calendar); i++) moved = addDays(moved, 1)
    return moved === date
  })
}

/**
 * A holiday applies when it covers the date (recurring holidays compare day and month only)
 * and it is for all regions or for the employee region.
 */
export const isPublicHoliday = (date: string, calendar: TLeaveCalendar): boolean =>
  calendar.holidays.some((holiday) => {
    if (holiday.location_id && calendar.locationId && holiday.location_id !== calendar.locationId) return false
    const from = toIsoDate(holiday.holiday_from)
    const to = toIsoDate(holiday.holiday_to || holiday.holiday_from)
    if (holiday.move_to_next_working_day && from === to && observedWeekday(from, date, holiday, calendar)) return true
    if (!holiday.is_recurring) return date >= from && date <= to
    const day = monthDay(date)
    const fromDay = monthDay(from)
    const toDay = monthDay(to)
    // a recurring range may wrap over the year end (e.g. 31 Dec - 01 Jan)
    return fromDay <= toDay ? day >= fromDay && day <= toDay : day >= fromDay || day <= toDay
  })

export const isWorkingDay = (date: string, calendar: TLeaveCalendar): boolean =>
  !isWeekendDay(date, calendar) && !isPublicHoliday(date, calendar)

/** A date is charged to the leave unless it is a weekend / public holiday the policy does not count */
export const isChargeableLeaveDay = (date: string, calendar: TLeaveCalendar, rules: TLeaveDayRules): boolean =>
  (rules.countWeekends || !isWeekendDay(date, calendar)) && (rules.countHolidays || !isPublicHoliday(date, calendar))

/** Next working day after the given date (the resumption date never falls on a weekend or holiday) */
export const nextWorkingDay = (date: string, calendar: TLeaveCalendar, maxDays = 366): string => {
  let current = addDays(date, 1)
  for (let i = 0; i < maxDays && !isWorkingDay(current, calendar); i++) current = addDays(current, 1)
  return current
}

export type TLeavePeriod = {
  start_date: string
  end_date: string
  resumption_date: string
  /** Days charged to the balance (equals the requested duration in days) */
  leave_days: number
  /** Calendar days from start to end date */
  calendar_days: number
  /** Dates charged to the balance */
  leave_dates: string[]
  /** The last day is a half day (duration ends with .5) */
  end_half_day: boolean
}

/**
 * Calculates end date and resumption date of a leave of `durationDays` (0.5 steps) starting on `startDate`.
 * Weekends and public holidays inside the period are skipped unless the policy counts them.
 */
export const calculateLeavePeriod = (
  startDate: string,
  durationDays: number,
  calendar: TLeaveCalendar,
  rules: TLeaveDayRules,
  maxCalendarDays = 732,
): TLeavePeriod => {
  if (!(durationDays > 0)) throw new LeaveRuleError('Duration must be greater than 0')
  if (Math.round(durationDays * 2) !== durationDays * 2) {
    throw new LeaveRuleError('Duration in days must be a whole or half day (e.g. 1, 1.5, 2)')
  }
  const start = toIsoDate(startDate)
  if (!isChargeableLeaveDay(start, calendar, rules)) {
    throw new LeaveRuleError('Start date falls on a weekend or public holiday that does not count as a leave day')
  }

  const wholeDays = Math.ceil(durationDays)
  const leaveDates: string[] = []
  let current = start
  for (let i = 0; leaveDates.length < wholeDays; i++) {
    if (i > maxCalendarDays) throw new LeaveRuleError('Duration is too long')
    if (isChargeableLeaveDay(current, calendar, rules)) leaveDates.push(current)
    if (leaveDates.length < wholeDays) current = addDays(current, 1)
  }

  const endDate = leaveDates[leaveDates.length - 1] ?? start
  const endHalfDay = wholeDays !== durationDays
  return {
    start_date: start,
    end_date: endDate,
    // after a half day the employee resumes on the same day
    resumption_date: endHalfDay ? endDate : nextWorkingDay(endDate, calendar),
    leave_days: durationDays,
    calendar_days: dayjs(endDate).diff(dayjs(start), 'day') + 1,
    leave_dates: leaveDates,
    end_half_day: endHalfDay,
  }
}

/** Number of days charged between two dates (both inclusive) */
export const countChargeableDays = (
  fromDate: string,
  toDate: string,
  calendar: TLeaveCalendar,
  rules: TLeaveDayRules,
): number => {
  let count = 0
  for (let current = toIsoDate(fromDate); current <= toIsoDate(toDate); current = addDays(current, 1)) {
    if (isChargeableLeaveDay(current, calendar, rules)) count++
  }
  return count
}

/** Converts an hours duration to days. PENDING CONFIRMATION: working hours per day (setting leave.hours_per_day, default 8) */
export const hoursToDays = (hours: number, hoursPerDay = 8): number => roundDays(hours / hoursPerDay)

/** ISO date ranges overlap (both ends inclusive) */
export const dateRangesOverlap = (aFrom: string, aTo: string, bFrom: string, bTo: string): boolean =>
  toIsoDate(aFrom) <= toIsoDate(bTo) && toIsoDate(bFrom) <= toIsoDate(aTo)

export const roundDays = (days: number): number => Math.round(days * 100) / 100

/** Completed months between two dates */
export const completedMonthsBetween = (fromDate: string | Date, toDate: string | Date): number =>
  Math.max(dayjs(toDate).diff(dayjs(fromDate), 'month'), 0)

/* ------------------------------------------ Eligibility ----------------------------------------- */

export type TLeaveEligibilityInput = {
  policy: {
    is_active: number
    is_visible_to_all: number
    employee_category: 'confirmed' | 'unconfirmed' | 'both'
    apply_all_paygrades: number
    /** the organization the policy is for; empty = every organization */
    organization_id?: number | null
  }
  detail: {
    eligible_gender: 'both' | 'male' | 'female'
    has_los_eligibility: number
    los_operator: 'equal_and_above' | 'below' | null
    los_months: number | null
  }
  /** Paygrades selected on the policy */
  paygradeIds: number[]
  employee: {
    emp_designation_id?: number | null
    employment_status?: 'confirmed' | 'unconfirmed' | null
    emp_per_gender?: string | null
    emp_join_date?: Date | string | null
    emp_doc_sponsor_id?: number | null
  }
  today: string
}

/**
 * Returns the reasons why the employee cannot use the policy (empty array = eligible).
 * PENDING CONFIRMATION: "visible to all employees" opens the policy to every paygrade.
 */
export const checkLeaveEligibility = ({ policy, detail, paygradeIds, employee, today }: TLeaveEligibilityInput): string[] => {
  const reasons: string[] = []
  if (!policy.is_active) reasons.push('Leave policy is inactive')
  if (policy.organization_id && Number(policy.organization_id) !== Number(employee.emp_doc_sponsor_id ?? 0)) reasons.push('This leave policy belongs to another organization')

  const paygradeEligible =
    Boolean(policy.apply_all_paygrades) ||
    Boolean(employee.emp_designation_id && paygradeIds.includes(employee.emp_designation_id))
  if (!policy.is_visible_to_all && !paygradeEligible) reasons.push('Your pay grade is not eligible for this leave policy')

  const status = employee.employment_status ?? 'unconfirmed'
  if (policy.employee_category !== 'both' && policy.employee_category !== status) {
    reasons.push(`Only ${policy.employee_category} employees are eligible for this leave policy`)
  }

  if (detail.eligible_gender !== 'both' && (employee.emp_per_gender ?? '').toLowerCase() !== detail.eligible_gender) {
    reasons.push(`Only ${detail.eligible_gender} employees are eligible for this leave policy`)
  }

  if (detail.has_los_eligibility && detail.los_operator && detail.los_months !== null) {
    if (!employee.emp_join_date) {
      reasons.push('Joining date is required to check the length of service')
    } else {
      const months = completedMonthsBetween(employee.emp_join_date, today)
      const ok = detail.los_operator === 'equal_and_above' ? months >= detail.los_months : months < detail.los_months
      if (!ok) {
        reasons.push(
          detail.los_operator === 'equal_and_above'
            ? `A length of service of at least ${detail.los_months} month(s) is required`
            : `Only employees with less than ${detail.los_months} month(s) of service are eligible`,
        )
      }
    }
  }
  return reasons
}

/* ---------------------------------------- Entitlement ------------------------------------------ */

/** Entitlement of the employee paygrade, falling back to the policy default */
export const resolveEntitlementDays = (paygradeDuration: number | string | null | undefined, defaultDuration: number | string | null | undefined): number =>
  roundDays(Number(paygradeDuration ?? defaultDuration ?? 0))

/**
 * Prorates the entitlement for an employee who started (joined / contract / confirmation) during the year.
 * PENDING CONFIRMATION: calendar days from the basis date to the year end / days in the year.
 */
export const calculateProratedDays = (entitled: number, basisDate: Date | string | null | undefined, year: number): number => {
  if (!basisDate) return roundDays(entitled)
  const basis = dayjs(basisDate)
  const yearStart = dayjs(`${year}-01-01`)
  const yearEnd = dayjs(`${year}-12-31`)
  if (basis.isAfter(yearEnd)) return 0
  if (!basis.isAfter(yearStart)) return roundDays(entitled)
  const daysInYear = yearEnd.diff(yearStart, 'day') + 1
  return roundDays((entitled * (yearEnd.diff(basis, 'day') + 1)) / daysInYear)
}

/**
 * Days accrued by `today` from the yearly entitlement.
 * PENDING CONFIRMATION: monthly accrues per completed month, daily per elapsed day, annual all at once.
 */
export const calculateAccruedDays = (
  entitled: number,
  frequency: 'daily' | 'monthly' | 'annual' | null | undefined,
  year: number,
  today: string,
): number => {
  const yearStart = dayjs(`${year}-01-01`)
  const yearEnd = dayjs(`${year}-12-31`)
  const now = dayjs(today)
  if (now.isBefore(yearStart)) return 0
  if (now.isAfter(yearEnd) || !frequency || frequency === 'annual') return roundDays(entitled)
  if (frequency === 'monthly') return roundDays((entitled * now.month()) / 12)
  const daysInYear = yearEnd.diff(yearStart, 'day') + 1
  return roundDays((entitled * (now.diff(yearStart, 'day') + 1)) / daysInYear)
}

/* ------------------------------------------- Balance ------------------------------------------- */

export type TLeaveBalanceFigures = {
  entitled_days: number | string
  accrued_days: number | string
  rollover_days: number | string
  rollover_expiry_date?: string | null
  additional_days: number | string
  reserved_days: number | string
  used_days: number | string
  pending_days: number | string
}

export type TLeaveBalanceResult = {
  /** Entitled (or accrued) + active rollover + additional - reserved */
  total_days: number
  available_days: number
  rollover_active: boolean
}

/**
 * available = (accrued for accrued policies, else entitled) + rollover (until expiry) + additional - reserved - used - pending
 */
export const calculateLeaveBalance = (
  figures: TLeaveBalanceFigures,
  options: { isAccrued: boolean; today: string },
): TLeaveBalanceResult => {
  const value = (v: number | string) => Number(v ?? 0)
  const rolloverActive = !figures.rollover_expiry_date || toIsoDate(options.today) <= toIsoDate(figures.rollover_expiry_date)
  const base = options.isAccrued ? value(figures.accrued_days) : value(figures.entitled_days)
  const total = roundDays(
    base + (rolloverActive ? value(figures.rollover_days) : 0) + value(figures.additional_days) - value(figures.reserved_days),
  )
  return {
    total_days: total,
    available_days: roundDays(total - value(figures.used_days) - value(figures.pending_days)),
    rollover_active: rolloverActive,
  }
}

/** Days carried to the next year: positive balance capped by the paygrade rollover days */
export const calculateRolloverDays = (previousAvailable: number, maxRolloverDays: number | string | null | undefined): number =>
  roundDays(Math.min(Math.max(previousAvailable, 0), Number(maxRolloverDays ?? 0)))
