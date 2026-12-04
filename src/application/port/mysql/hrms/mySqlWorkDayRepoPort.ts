import { HrWorkDay } from '@/infrastructure/orm/sqlize/models/HrWorkDay'

export type TWorkDayTarget = 'department' | 'paygrade'

export type mySqlWorkDayRepoPort<T> = {
  /** Every active department / designation (the pay grade is the designation, stored as target_type 'paygrade') */
  listTargets: (type: TWorkDayTarget, transaction: T) => Promise<{ id: number; name: string }[]>
  listRows: (type: TWorkDayTarget, transaction: T) => Promise<HrWorkDay[]>
  /** Inserts or updates one row per target */
  upsert: (
    type: TWorkDayTarget,
    targetId: number,
    days: Record<string, number>,
    employeeId: number | undefined,
    transaction: T,
  ) => Promise<void>
}
