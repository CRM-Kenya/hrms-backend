import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import {
  Table,
  Column,
  ForeignKey,
  Model,
  BelongsTo,
  DataType,
} from 'sequelize-typescript'
import { Department } from './Department'
import { MServiceLine } from './MServiceLine'
import { Employee } from './Employee'
import { MServiceType } from './MServiceType'

@Table({
  tableName: 'serviceline_incharge',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class ServiceLineIncharge extends Model {
  @ForeignKey(() => Employee)
  @Column({
    type: DataType.INTEGER.UNSIGNED,
    allowNull: false,
    primaryKey: true,
  })
  incharge_id!: number

  @ForeignKey(() => MServiceLine)
  @Column({
    type: DataType.INTEGER.UNSIGNED,
    allowNull: false,
    primaryKey: true,
  })
  service_line_id!: number

  @ForeignKey(() => MServiceType)
  @Column({
    type: DataType.INTEGER.UNSIGNED,
    allowNull: false,
    primaryKey: true,
  })
  service_type_id!: number

  @BelongsTo(() => Employee, { foreignKey: 'incharge_id' })
  incharge!: Employee

  @BelongsTo(() => MServiceLine, { foreignKey: 'service_line_id' })
  serviceLine!: MServiceLine

  @BelongsTo(() => MServiceType, { foreignKey: 'service_type_id' })
  serviceType!: MServiceType
}
