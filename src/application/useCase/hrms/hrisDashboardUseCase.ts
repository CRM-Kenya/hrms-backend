import { Transaction } from 'sequelize'
import dayjs from 'dayjs'
import { mySqlHrisDashboardRepoPort, TDashboardEmployee } from '@/application/port/mysql/hrms/mySqlHrisDashboardRepoPort'

/** HRIS dashboard analytics (GET /hrms/hris/dashboard): workforce counts of the ACTIVE employees, HR only */
export const AGE_GROUPS = [
  { label: 'Under 25', min: 0, max: 24 },
  { label: '25 - 34', min: 25, max: 34 },
  { label: '35 - 44', min: 35, max: 44 },
  { label: '45 - 54', min: 45, max: 54 },
  { label: '55+', min: 55, max: 200 },
]

/** Redeployment statuses shown on the dashboard; cancelled requests are left out */
export const REDEPLOYMENT_LABELS: Record<string, 'Pending' | 'Approved' | 'Declined'> = {
  pending_processing: 'Pending',
  approved: 'Approved',
  effected: 'Approved',
  declined: 'Declined',
}

const NOT_SET = 'Not set'
const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)
const round1 = (n: number) => Math.round(n * 10) / 10

const countBy = (rows: TDashboardEmployee[], keyOf: (e: TDashboardEmployee) => string) => {
  const map = new Map<string, number>()
  rows.forEach((e) => map.set(keyOf(e), (map.get(keyOf(e)) ?? 0) + 1))
  return map
}

const average = (values: number[]) => (values.length ? round1(values.reduce((a, b) => a + b, 0) / values.length) : 0)

/** Pure aggregation of the dashboard figures (exported for unit tests) */
export const buildDashboard = (
  employees: TDashboardEmployee[],
  redeploymentStatuses: string[],
  names: { departments: Map<number, string>; offices: Map<number, string> },
  today = dayjs(),
) => {
  const ages = employees.filter((e) => e.date_of_birth).map((e) => today.diff(dayjs(e.date_of_birth), 'year'))
  const service = employees.filter((e) => e.join_date).map((e) => Math.max(0, today.diff(dayjs(e.join_date), 'month') / 12))

  const sorted = (map: Map<string, number>) =>
    [...map.entries()].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))

  const byGender = countBy(employees, (e) => (e.gender ? cap(e.gender) : NOT_SET))
  const redeployment = { Approved: 0, Pending: 0, Declined: 0 }
  redeploymentStatuses.forEach((s) => {
    const label = REDEPLOYMENT_LABELS[s]
    if (label) redeployment[label] += 1
  })

  return {
    total_employees: employees.length,
    total_redeployments: redeployment.Approved + redeployment.Pending + redeployment.Declined,
    average_age: average(ages),
    /** Employees that have a date of birth / join date (the averages and age groups use only these) */
    age_known: ages.length,
    average_length_of_service: average(service),
    service_known: service.length,
    by_department: sorted(countBy(employees, (e) => (e.department_id ? names.departments.get(e.department_id) ?? NOT_SET : NOT_SET))),
    by_location: sorted(countBy(employees, (e) => (e.office_id ? names.offices.get(e.office_id) ?? NOT_SET : NOT_SET))),
    by_contract_type: sorted(countBy(employees, (e) => (e.contract_type ? cap(e.contract_type) : NOT_SET))),
    by_gender: sorted(byGender),
    by_age_group: AGE_GROUPS.map((g) => ({
      label: g.label,
      count: employees.filter((e) => {
        if (!e.date_of_birth) return false
        const age = today.diff(dayjs(e.date_of_birth), 'year')
        return age >= g.min && age <= g.max
      }).length,
    })),
    redeployment_status: (Object.keys(redeployment) as (keyof typeof redeployment)[]).map((label) => ({ label, count: redeployment[label] })),
  }
}

export const hrisDashboardUseCase = async (
  query: { department_id?: number; office_id?: number },
  repo: mySqlHrisDashboardRepoPort<Transaction>,
  transaction: Transaction,
) => {
  const [employees, departments, offices] = await Promise.all([
    repo.activeEmployees(query, transaction),
    repo.departments(transaction),
    repo.offices(transaction),
  ])
  const statuses = await repo.redeploymentStatuses(
    employees.map((e) => e.id),
    transaction,
  )
  return {
    ...buildDashboard(employees, statuses, {
      departments: new Map(departments.map((d) => [d.id, d.name])),
      offices: new Map(offices.map((o) => [o.id, o.name])),
    }),
    filters: { departments, offices },
  }
}
