export type MySqlEmployeePayrollReportRepoPort<T> = {
  employeePayrollReport: (options: {}) => Promise<{
    rows: any[]
    count: number
  }>
}
