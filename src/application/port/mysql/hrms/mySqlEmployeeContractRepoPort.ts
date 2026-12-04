import { Contract_Type } from '@/infrastructure/configs/constants/enums'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'

export type TEmployeeContractUpdate = {
  emp_contract_type: Contract_Type
  contract_start_date: string
  contract_end_date: string | null
  updated_by?: number
}

/** Employee contract period, used to check an extension */
export type TEmployeeContractPeriod = {
  id: number
  code: string
  contract_start_date: string | null
  contract_end_date: string | null
}

export type TContractExtensionInput = {
  employeeId: number
  proposedEndDate: string
  details: string | null
  /** pending = waits for approval, effected = applied at once */
  status: 'pending' | 'effected'
  createdBy: number
}

export type mySqlEmployeeContractRepoPort<T> = {
  findByCodes: (codes: string[], transaction: T) => Promise<Employee[]>
  updateContract: (id: number, input: TEmployeeContractUpdate, transaction: T) => Promise<void>
  findPeriodsByCodes: (codes: string[], transaction: T) => Promise<TEmployeeContractPeriod[]>
  createExtension: (input: TContractExtensionInput, transaction: T) => Promise<void>
}
