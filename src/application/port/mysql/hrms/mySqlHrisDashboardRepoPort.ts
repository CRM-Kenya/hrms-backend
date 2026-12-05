export type TDashboardEmployee = {
  id: number
  department_id: number | null
  office_id: number | null
  gender: string | null
  contract_type: string | null
  date_of_birth: string | null
  join_date: string | null
}

export type TNamedOption = { id: number; name: string }

export type mySqlHrisDashboardRepoPort<T> = {
  /** Active employees (optionally of one department / office) with only the fields the analytics need */
  activeEmployees: (filter: { department_id?: number; office_id?: number }, transaction: T) => Promise<TDashboardEmployee[]>
  /** Redeployment requests of the given employees, one status per request */
  redeploymentStatuses: (employeeIds: number[], transaction: T) => Promise<string[]>
  departments: (transaction: T) => Promise<TNamedOption[]>
  offices: (transaction: T) => Promise<TNamedOption[]>
}
