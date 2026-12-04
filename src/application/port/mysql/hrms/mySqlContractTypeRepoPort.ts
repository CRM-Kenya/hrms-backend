import { HrContractType } from '@/infrastructure/orm/sqlize/models/HrContractType'

export type TContractTypeInput = {
  title?: string
  description?: string | null
  has_end_date?: number
  is_extendable?: number
  is_active?: number
}

export type mySqlContractTypeRepoPort<T> = {
  list: (query: { search?: string; isActive?: number }, transaction: T) => Promise<HrContractType[]>
  getSingle: (id: number, transaction: T) => Promise<HrContractType | null>
  findByTitle: (title: string, transaction: T, excludeId?: number) => Promise<HrContractType | null>
  create: (input: TContractTypeInput, userId: number | undefined, transaction: T) => Promise<HrContractType>
  edit: (id: number, input: TContractTypeInput, userId: number | undefined, transaction: T) => Promise<void>
  delete: (id: number, transaction: T) => Promise<void>
  /** Employee contracts of this type (matched on the title) */
  countContracts: (title: string, transaction: T) => Promise<number>
  /** Expiry reminders of this type */
  countReminders: (id: number, transaction: T) => Promise<number>
}
