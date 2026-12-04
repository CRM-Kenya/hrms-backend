import { EmployeeContract } from '@/infrastructure/orm/sqlize/models/EmployeeContract'

export type TContractScope = 'active' | 'inactive' | 'expiring' | 'all'

export type TContractListRow = {
  id: number
  code: string
  employee_name: string
  department: string | null
  designation: string | null
  office: string | null
  contract_type: string | null
  contract_start_date: string | null
  contract_end_date: string | null
  employment_start_date: string | null
  is_active: number
}

export type TEmployeeBasics = {
  id: number
  code: string
  employee_name: string
  email: string | null
  gender: string | null
  date_of_birth: string | null
  is_active: number
  department_id: number | null
  department: string | null
  designation_id: number | null
  designation: string | null
  office: string | null
  employment_start_date: string | null
  emp_contract_type: string | null
  contract_start_date: string | null
  contract_end_date: string | null
  line_manager_id: number | null
  hod_id: number | null
  monthly_gross_salary: number | null
}

export type TContractTypeInfo = { id: number; title: string; has_end_date: boolean; is_active: boolean }

export type TContractWrite = {
  employee_id: number
  contract_type: string
  contract_start_date: string
  contract_end_date: string | null
  employment_start_date: string | null
  designation_id: number | null
  annual_gross_salary: number | null
  remarks: string | null
}

export type TEmployeeSync = {
  emp_contract_type: 'permanent' | 'temporary'
  contract_start_date: string
  contract_end_date: string | null
  emp_join_date?: string
  emp_designation_id?: number
}

export type mySqlHrisContractRepoPort<T> = {
  listEmployees: (
    query: { search?: string; department_id?: number; contract_type?: string; scope: TContractScope; expiringDays: number; page: number; pageSize: number },
    transaction: T,
  ) => Promise<{ rows: TContractListRow[]; count: number }>
  getBasics: (employeeId: number, transaction: T) => Promise<TEmployeeBasics | null>
  getPartnerId: (employeeId: number, transaction: T) => Promise<number | null>
  history: (employeeId: number, transaction: T) => Promise<EmployeeContract[]>
  getContract: (id: number, transaction: T) => Promise<EmployeeContract | null>
  findContractType: (title: string, transaction: T) => Promise<TContractTypeInfo | null>
  createContract: (input: TContractWrite, userId: number | undefined, transaction: T) => Promise<number>
  updateContract: (id: number, input: Partial<TContractWrite>, userId: number | undefined, transaction: T) => Promise<void>
  deleteContract: (id: number, transaction: T) => Promise<void>
  syncEmployee: (employeeId: number, input: TEmployeeSync, userId: number | undefined, transaction: T) => Promise<void>
  designationExists: (id: number, transaction: T) => Promise<boolean>
  activeEmployeeExists: (id: number, transaction: T) => Promise<boolean>
  setSupervisors: (employeeId: number, input: { line_manager_id?: number | null; partner_id?: number | null }, userId: number | undefined, transaction: T) => Promise<void>
  setEmploymentStart: (employeeId: number, date: string, userId: number | undefined, transaction: T) => Promise<void>
}
