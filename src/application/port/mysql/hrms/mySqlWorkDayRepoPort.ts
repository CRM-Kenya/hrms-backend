import { HrWorkDay } from '@/infrastructure/orm/sqlize/models/HrWorkDay'

export type TWorkDayTarget = 'department' | 'paygrade'

export type mySqlWorkDayRepoPort<T> = {
  /** Every active department / designation (the pay grade is the designation, stored as target_type 'paygrade') */
  listTargets: (type: TWorkDayTarget, transaction: T) => Promise<{ id: number; name: string }[]>
  /** The rows of the organization and the shared ones (no organization) */
  listRows: (type: TWorkDayTarget, organizationId: number | null, transaction: T) => Promise<HrWorkDay[]>
  /** Inserts or updates one row per target */
  upsert: (
    type: TWorkDayTarget,
    targetId: number,
    organizationId: number | null,
    days: Record<string, number>,
    employeeId: number | undefined,
    transaction: T,
  ) => Promise<void>
}
