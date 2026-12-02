import { FindAndCountOptions } from 'sequelize'
import { LeaveDayAdjustment } from '@/infrastructure/orm/sqlize/models/LeaveDayAdjustment'
import { LeaveDayAdjustmentEmployee } from '@/infrastructure/orm/sqlize/models/LeaveDayAdjustmentEmployee'
import { HrAudienceTarget } from '@/infrastructure/orm/sqlize/models/HrAudienceTarget'
import { PostApiV1HrmsLeaveReservedDaysBodyTargetMode } from '@/domain/types/models/api.schemas'

/** Select mode of the reserved / additional / blocked days body (same enum for the three actions) */
export type TLeaveAdjustmentTargetMode = PostApiV1HrmsLeaveReservedDaysBodyTargetMode

export type TLeaveAdjustmentType = LeaveDayAdjustment['adjustment_type']

export type TLeaveAdjustmentHeader = Partial<
  Pick<
    LeaveDayAdjustment,
    | 'adjustment_type'
    | 'target_mode'
    | 'year'
    | 'is_recurrent'
    | 'total_days'
    | 'start_date'
    | 'end_date'
    | 'remarks'
    | 'notify_employees'
    | 'enable_rollover'
    | 'bulk_upload_id'
    | 'is_active'
    | 'created_by'
    | 'updated_by'
  >
>

export type TLeaveAdjustmentTarget = { target_type: TLeaveAdjustmentTargetMode; target_id: number | null }

export type TLeaveAdjustmentEmployeeRow = { employee_id: number; policy_id: number; days: number }

export type TLeaveAdjustmentWithTargets = LeaveDayAdjustment & { targets: HrAudienceTarget[] }

export type mySqlLeaveDayAdjustmentRepoPort<T> = {
  create: (input: TLeaveAdjustmentHeader, transaction: T) => Promise<LeaveDayAdjustment>
  update: (id: number, input: TLeaveAdjustmentHeader, transaction: T) => Promise<void>
  /** Action with policies, employees and targets */
  getSingle: (id: number, type: TLeaveAdjustmentType, transaction: T) => Promise<TLeaveAdjustmentWithTargets | null>
  savePolicies: (adjustmentId: number, policyIds: number[], transaction: T) => Promise<void>
  saveTargets: (adjustmentId: number, targets: TLeaveAdjustmentTarget[], userId: number | undefined, transaction: T) => Promise<void>
  /** Replaces the employee rows; returns the rows that were active before */
  replaceEmployees: (adjustmentId: number, rows: TLeaveAdjustmentEmployeeRow[], userId: number | undefined, transaction: T) => Promise<LeaveDayAdjustmentEmployee[]>
  /** Deactivates the action and its rows; returns the rows that were active */
  deactivate: (id: number, userId: number | undefined, transaction: T) => Promise<LeaveDayAdjustmentEmployee[]>
  /** Active rows of the given ids and action type (with their action) */
  findEmployeeRows: (ids: number[], type: TLeaveAdjustmentType, transaction: T) => Promise<LeaveDayAdjustmentEmployee[]>
  deactivateEmployeeRows: (ids: number[], transaction: T) => Promise<void>
  listEmployeeRows: (options: FindAndCountOptions) => Promise<{ rows: LeaveDayAdjustmentEmployee[]; count: number }>
  /** Active employees of the select mode */
  resolveEmployees: (mode: TLeaveAdjustmentTargetMode, departmentIds: number[], employeeIds: number[], transaction: T) => Promise<number[]>
  findModuleIdByCode: (code: string, transaction: T) => Promise<number | null>
}
