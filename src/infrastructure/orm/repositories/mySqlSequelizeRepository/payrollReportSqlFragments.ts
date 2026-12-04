import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
/**
 * Shared SQL fragments for employee payroll report (working-day counts).
 * Keeps mySqlEmpPayRollRepository maintainable — one definition per pattern.
 */

/** Cross-join digits 0–9 twice → n ∈ [0, 99] */
export const PAYROLL_SQL_NUMBERS_0_99 = `
FROM (
  SELECT a.N + b.N * 10 AS n
  FROM
    (SELECT 0 AS N UNION SELECT 1 UNION SELECT 2 UNION SELECT 3 UNION SELECT 4
     UNION SELECT 5 UNION SELECT 6 UNION SELECT 7 UNION SELECT 8 UNION SELECT 9) a,
    (SELECT 0 AS N UNION SELECT 1 UNION SELECT 2 UNION SELECT 3 UNION SELECT 4
     UNION SELECT 5 UNION SELECT 6 UNION SELECT 7 UNION SELECT 8 UNION SELECT 9) b
) t`

/** Count Mon–Fri working days in [start, end], excluding holidays_setting. */
export function payrollSqlWorkingDaysCount(start: string, end: string): string {
  return `
(SELECT COUNT(*) FROM (
  SELECT DATE_ADD('${start}', INTERVAL t.n DAY) AS work_date
  ${PAYROLL_SQL_NUMBERS_0_99}
  WHERE DATE_ADD('${start}', INTERVAL t.n DAY) BETWEEN '${start}' AND '${end}'
) all_days
WHERE DAYOFWEEK(work_date) NOT IN (6, 7)
  AND work_date NOT IN (
    SELECT holiday_from FROM ${CRM_SCHEMA}.holidays_setting
    WHERE holiday_from BETWEEN '${start}' AND '${end}'
  ))`
}

/** Same as workingDaysCount but period starts at max(employee join, start). Uses Employee.emp_join_date. */
export function payrollSqlWorkingDaysCountJoinProrated(
  start: string,
  end: string,
): string {
  return `
(SELECT COUNT(*) FROM (
  SELECT DATE_ADD(GREATEST(Employee.emp_join_date, '${start}'), INTERVAL t.n DAY) AS work_date
  ${PAYROLL_SQL_NUMBERS_0_99}
  WHERE DATE_ADD(GREATEST(Employee.emp_join_date, '${start}'), INTERVAL t.n DAY)
        BETWEEN GREATEST(Employee.emp_join_date, '${start}') AND '${end}'
) all_days
WHERE DAYOFWEEK(work_date) NOT IN (6, 7)
  AND work_date NOT IN (
    SELECT holiday_from FROM ${CRM_SCHEMA}.holidays_setting
    WHERE holiday_from BETWEEN GREATEST(Employee.emp_join_date, '${start}') AND '${end}'
  ))`
}
