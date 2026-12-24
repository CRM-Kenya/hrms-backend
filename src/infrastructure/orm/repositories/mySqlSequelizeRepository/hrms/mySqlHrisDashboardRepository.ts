import { Transaction } from 'sequelize'
import { mySqlHrisDashboardRepoPort } from '@/application/port/mysql/hrms/mySqlHrisDashboardRepoPort'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { MOffices } from '@/infrastructure/orm/sqlize/models/MOffices'
import { EmployeeRedeploymentRequest } from '@/infrastructure/orm/sqlize/models/EmployeeRedeploymentRequest'

const dateText = (value: unknown) => (value ? String(value).slice(0, 10) : null)

export const MySqlHrisDashboardRepository: mySqlHrisDashboardRepoPort<Transaction> = {
  activeEmployees: async (filter, transaction) => {
    const rows = await Employee.findAll({
      where: {
        is_active: 1,
        ...(filter.department_id ? { emp_department_id: filter.department_id } : {}),
        ...(filter.office_id ? { office_id: filter.office_id } : {}),
      },
      attributes: ['id', 'emp_department_id', 'office_id', 'emp_per_gender', 'emp_contract_type', 'emp_per_dob', 'emp_join_date'],
      raw: true,
      // a query without a limit is not organization-scoped by default: the dashboard counts only the admin's organizations
      orgScoped: true,
      transaction,
    } as Parameters<typeof Employee.findAll>[0])
    return rows.map((r) => ({
      id: r.id,
      department_id: r.emp_department_id ?? null,
      office_id: r.office_id ?? null,
      gender: r.emp_per_gender ? String(r.emp_per_gender).toLowerCase() : null,
      contract_type: r.emp_contract_type ? String(r.emp_contract_type).toLowerCase() : null,
      date_of_birth: dateText(r.emp_per_dob),
      join_date: dateText(r.emp_join_date),
    }))
  },

  redeploymentStatuses: async (employeeIds, transaction) => {
    if (!employeeIds.length) return []
    const rows = await EmployeeRedeploymentRequest.findAll({ where: { employee_id: employeeIds }, attributes: ['status'], raw: true, transaction })
    return rows.map((r) => r.status as string)
  },

  departments: async (transaction) =>
    (await Department.findAll({ attributes: ['id', 'name'], order: [['name', 'ASC']], raw: true, transaction })).map((d) => ({ id: d.id, name: d.name })),

  offices: async (transaction) =>
    (await MOffices.findAll({ attributes: ['id', 'name'], order: [['name', 'ASC']], raw: true, transaction })).map((o) => ({ id: o.id, name: o.name })),
}
