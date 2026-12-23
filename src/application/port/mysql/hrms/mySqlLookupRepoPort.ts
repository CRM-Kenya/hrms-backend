import { MHrLookup } from '@/infrastructure/orm/sqlize/models/MHrLookup'

/** B103 System Control: lookup values (m_hr_lookup) */
export type mySqlLookupRepoPort<T> = {
  /** Every row's list identifier (to count the values of each list) */
  listTypesOfAll: (transaction: T) => Promise<string[]>
  list: (type: string, includeInactive: boolean, transaction: T) => Promise<MHrLookup[]>
  find: (id: number, transaction: T) => Promise<MHrLookup | null>
  findByCode: (type: string, code: string, ignoreId: number | null, transaction: T) => Promise<MHrLookup | null>
  create: (data: Partial<MHrLookup>, transaction: T) => Promise<MHrLookup>
  update: (row: MHrLookup, data: Partial<MHrLookup>, transaction: T) => Promise<MHrLookup>
  destroy: (row: MHrLookup, transaction: T) => Promise<void>
}
