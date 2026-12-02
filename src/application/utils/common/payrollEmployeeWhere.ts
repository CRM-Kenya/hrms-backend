import { Sequelize } from 'sequelize'
import { sequelize } from '@/infrastructure/orm/sqlize'

/**
 * Join-date window: employees included when
 * GREATEST(emp_join_date, period_start) <= period_end
 * (same idea as payroll timesheet SQL using GREATEST with period bounds).
 */
export function payrollEmployeeJoinDateWhereClause(
  startDate: string,
  endDate: string,
) {
  // Sequelize aliases the Employee model as `Employee` in SQL (table is `employees`).
  return Sequelize.literal(
    `(GREATEST(\`Employee\`.\`emp_join_date\`, ${sequelize.escape(startDate)}) <= ${sequelize.escape(endDate)})`,
  )
}
