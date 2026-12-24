import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { BelongsTo, Column, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { AssignScheduleInventory } from './AssignScheduleInventory'
import { ScheduleMaster } from './ScheduleMaster'
import { Employee } from './Employee'

@Table({
  tableName: 'schedule_inventory_replacements',
  schema: CRM_SCHEMA,
  timestamps: true,
  underscored: true,
})
export class ScheduleInventoryReplacement extends CommonModel {
  @ForeignKey(() => AssignScheduleInventory)
  @Column
  old_assign_schedule_inventory_id: number

  @Column
  old_schedule_master_id: number

  @Column
  old_employee_id: number

  @ForeignKey(() => AssignScheduleInventory)
  @Column
  new_assign_schedule_inventory_id: number

  @ForeignKey(() => ScheduleMaster)
  @Column({ allowNull: true })
  new_schedule_master_id: number

  @ForeignKey(() => Employee)
  @Column({ allowNull: true })
  new_employee_id: number

  @Column
  purchase_price: number

  @Column
  purchase_date: Date

  @Column
  replacement_date: Date

  @Column
  lease_period: number

  @Column
  replaced_serialnumber: string

  @Column
  replaced_monthlyrental: number

  @Column
  replaced_quarterly_rental: number

  @Column
  replaced_unit_price: number

  @Column({ defaultValue: 1 })
  is_active: number

  @BelongsTo(() => AssignScheduleInventory, {
    foreignKey: 'old_assign_schedule_inventory_id',
    as: 'oldAssignScheduleInventory',
  })
  oldAssignScheduleInventory: AssignScheduleInventory

  @BelongsTo(() => AssignScheduleInventory, {
    foreignKey: 'new_assign_schedule_inventory_id',
    as: 'newAssignScheduleInventory',
  })
  newAssignScheduleInventory: AssignScheduleInventory

  @BelongsTo(() => ScheduleMaster, {
    foreignKey: 'old_schedule_master_id',
    as: 'oldScheduleMaster',
  })
  oldScheduleMaster: ScheduleMaster

  @BelongsTo(() => ScheduleMaster, {
    foreignKey: 'new_schedule_master_id',
    as: 'newScheduleMaster',
  })
  newScheduleMaster: ScheduleMaster

  @BelongsTo(() => Employee, {
    foreignKey: 'new_employee_id',
    as: 'employee',
  })
  employee: Employee
}
