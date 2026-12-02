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

@Table({
  tableName: 'serviceline_department',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class ServiceLineDepartment extends Model {
  @ForeignKey(() => Department)
  @Column({
    type: DataType.INTEGER.UNSIGNED,
    allowNull: false,
    primaryKey: true,
  })
  department_id!: number

  @ForeignKey(() => MServiceLine)
  @Column({
    type: DataType.INTEGER.UNSIGNED,
    allowNull: false,
    primaryKey: true,
  })
  service_line_id!: number

  @BelongsTo(() => Department, { foreignKey: 'department_id' })
  department!: Department

  @BelongsTo(() => MServiceLine, { foreignKey: 'service_line_id' })
  serviceLine!: MServiceLine
}
