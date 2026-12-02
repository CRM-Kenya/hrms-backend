import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import {
  BelongsTo,
  Column,
  DataType,
  ForeignKey,
  Table,
} from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { MLeaveRequestType } from './MLeaveRequestType'

@Table({
  tableName: 'leave_entitlements',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class LeaveEntitlements extends CommonModelMasters {
  @ForeignKey(() => MLeaveRequestType)
  @Column
  leave_type_id!: number

  @Column({
    type: DataType.STRING(100),
    allowNull: true,
  })
  entitlement_desc!: string

  @Column({
    type: DataType.STRING(20),
    allowNull: false,
  })
  days!: string

  @BelongsTo(() => MLeaveRequestType, {
    foreignKey: 'leave_type_id',
    as: 'leaveType',
  })
  leaveType!: MLeaveRequestType
}
