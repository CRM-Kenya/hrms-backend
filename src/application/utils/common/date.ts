import {
  dateFormatDMY,
  dateFormatDMYThmsSSSZ,
} from '@/infrastructure/configs/constants/commonConstant'
import dayjs from 'dayjs'
import timezone from 'dayjs/plugin/timezone'
import utc from 'dayjs/plugin/utc'

/**
 * Converts a date string from the format 'YYYYMMDD' to 'YYYY-MM-DD'.
 *
 * @param {string} dateString - The date string in the format 'YYYYMMDD'.
 * @return {string} The date string in the format 'YYYY-MM-DD'.
 */
// TODO use dayjs function
export const toIsoDateString = (dateString: string): string => {
  const year = dateString.substring(0, 4)
  const month = dateString.substring(4, 6)
  const day = dateString.substring(6, 8)

  return `${year}-${month}-${day}`
}

/**
 * @description Converts a date string from the format "YYYY-MM-DD" to "YYYYMMDD".
 * @category Utils function for date
 * @param {string} dateString - The date string in the format "YYYY-MM-DD".
 * @return {string} The converted date string in the format "YYYYMMDD".
 */
// TODO use dayjs function
export const toYYYMMDDFormat = (dateString: string): string => {
  return dateString.replace(/-/g, '')
}

// TODO use dayjs function
export const formatISOString = (isoString: string): string => {
  const date = new Date(isoString)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0') // Months are 0-based
  const day = String(date.getDate()).padStart(2, '0')
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  const seconds = String(date.getSeconds()).padStart(2, '0')
  const milliseconds = String(date.getMilliseconds()).padStart(3, '0')
  const formattedString = `${year}-${month}-${day} ${hours}:${minutes}:${seconds}.${milliseconds}`
  return formattedString
}

/**
 * Initialize dayjs extensions
 */
export const initDayjs = (): void => {
  dayjs.extend(timezone)
  dayjs.extend(utc)
  dayjs.tz.setDefault('Africa/Nairobi')
}

/**
 * Converts a datetime string/Date to Iso DateTime String With TimeZone.
 * @param {string | Date} date - The date to convert
 * @param {string} format - The date format(default 'YYYY-MM-DDTHH:mm:ss.SSSZ' )
 * @return {string} The dateTime string in the default or the specified format.
 */
export const toIsoDateTimeStringWithTimeZone = (
  date: string | Date,
  format: string = dateFormatDMYThmsSSSZ,
) => dayjs.tz(date).format(format)

/**
 * Get the current datetime string in Iso DateTime format With TimeZone.
 * @param {string} format - The datetime format(default 'YYYY-MM-DDTHH:mm:ss.SSSZ' )
 * @return {string} The datetime string in the default or the specified format.
 */
export const getCurrentDateTimeStringWithTimeZone = (
  format: string = dateFormatDMYThmsSSSZ,
) => dayjs().tz().format(format)

/**
 * Get the current date string in Iso Date format With TimeZone.
 * @param {string} format - The date format(default 'YYYY-MM-DD' )
 * @return {string} The date string in the default or the specified format.
 */
export const getCurrentDateStringWithTimeZone = (
  format: string = dateFormatDMY,
) => dayjs().tz().format(format)

/**
 * Converts a date string/Date/number/Dayjs to Iso Date String With TimeZone.
 * @param {string | Date | number | dayjs.Dayjs} date - The date to convert
 * @param {string} format - The date format(default 'YYYY-MM-DD' )
 * @return {string} The date string in the default or the specified format.
 */
export const toDateStringWithTimeZone = (
  date: string | Date | number | undefined | dayjs.Dayjs,
  format: string = dateFormatDMY,
) => dayjs.tz(date).format(format)

/**
 * Converts a date string/number to date With TimeZone.
 * @param {string | number} date
 * @return {dayjs} The date.
 */
export const toDateWithTimeZone = (date: string | number) => dayjs.tz(date)

/**
 * Format the start and end date to include time.
 * @param {string} startDate - The start date in 'YYYY-MM-DD' format.
 * @param {string} endDate - The end date in 'YYYY-MM-DD' format.
 * @returns {Object} - An object containing formatted start and end dates.
 */
export const formatDateRange = (startDate: Date, endDate: Date) => {
  const formattedStartDate = dayjs
    .tz(startDate)
    .startOf('day')
    .format('YYYY-MM-DD HH:mm:ss')
  const formattedEndDate = dayjs
    .tz(endDate)
    .endOf('day')
    .format('YYYY-MM-DD HH:mm:ss')
  return { formattedStartDate, formattedEndDate }
}
export const formatDate = () => {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  const hours = String(now.getHours()).padStart(2, '0')
  const minutes = String(now.getMinutes()).padStart(2, '0')
  const seconds = String(now.getSeconds()).padStart(2, '0')

  return `${year}-${month}-${day}_${hours}-${minutes}-${seconds}`
}

export const convertHMSToSeconds = (time: string): number => {
  const [h = 0, m = 0, s = 0] = time.split(':').map(Number)
  return h * 3600 + m * 60 + s
}

export const convertSecondsToHMS = (seconds: number): string => {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60

  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(
    s,
  ).padStart(2, '0')}`
}

export const getFiscalYear = (startDate :string) => {
  const date = new Date(startDate);
  const year = date.getFullYear();
  const month = date.getMonth() + 1; // JavaScript months are 0-based

  let fiscalStartYear = month >= 10 ? year : year - 1;
  let fiscalStartDate = `${fiscalStartYear}-10-01`;
  let fiscalEndDate = `${fiscalStartYear + 1}-09-30`;

  return { fiscalStartDate, fiscalEndDate };
}

export const formatNewDate = (dateString :string) => {
  const date = new Date(dateString);
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${day}-${month}-${year}`;
}

/**
 * Get current datetime in Kenya timezone (Africa/Nairobi).
 * Returns a string in MySQL-friendly format (YYYY-MM-DD HH:mm:ss).
 * Call when needed to get the current time (not evaluated at module load).
 */
export const getKenyaTime = (): string =>
  dayjs().tz('Africa/Nairobi').format('YYYY-MM-DD HH:mm:ss')

export const getDatesBetween = (start: Date, end: Date): Date[] => {
  const dates: Date[] = []
  const d = new Date(start)

  while (d <= end) {
    dates.push(new Date(d))
    d.setDate(d.getDate() + 1)
  }

  return dates
}

export const hoursToTimeString = (hours: number): string => {
  return `${hours.toString().padStart(2, '0')}:00:00`
}
