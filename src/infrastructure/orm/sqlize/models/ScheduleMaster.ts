import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Column, HasMany, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { AssignScheduleInventory } from './AssignScheduleInventory'
import { ScheduleSummary } from './ScheduleSummary'

@Table({
  tableName: 'schedule_master',
  schema: CRM_SCHEMA,
  timestamps: true,
  underscored: true,
})
export class ScheduleMaster extends CommonModel {
  @Column
  schedule_master_name: string

  @Column({ defaultValue: 1 })
  is_active: number

  @HasMany(() => AssignScheduleInventory, { foreignKey: 'schedule_master_id' })
  assignScheduleInventories: AssignScheduleInventory[]

  @HasMany(() => ScheduleSummary, { foreignKey: 'schedule_master_id' })
  scheduleSummaries: ScheduleSummary[]
}
