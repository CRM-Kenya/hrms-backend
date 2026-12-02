import { Contract_Type } from '@/infrastructure/configs/constants/enums'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'

export type TEmployeeContractUpdate = {
  emp_contract_type: Contract_Type
  contract_start_date: string
  contract_end_date: string | null
  updated_by?: number
}

export type mySqlEmployeeContractRepoPort<T> = {
  findByCodes: (codes: string[], transaction: T) => Promise<Employee[]>
  updateContract: (id: number, input: TEmployeeContractUpdate, transaction: T) => Promise<void>
}
