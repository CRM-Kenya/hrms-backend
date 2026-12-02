import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import {
  BelongsTo,
  Column,
  DataType,
  ForeignKey,
  Table,
} from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { MProjectStatus } from './MProjectStatus'
import { MServiceLine } from './MServiceLine'

@Table({
  tableName: 'm_project_status_service_line',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class MProjectStatusServiceLine extends CommonModelMasters {
  @ForeignKey(() => MProjectStatus)
  @Column({
    type: DataType.INTEGER.UNSIGNED,
    allowNull: false,
  })
  status_id!: number

  @ForeignKey(() => MServiceLine)
  @Column({
    type: DataType.INTEGER.UNSIGNED,
    allowNull: false,
  })
  service_line_id!: number

  @Column({
    type: DataType.TINYINT,
    defaultValue: 1,
  })
  is_active!: number

  @BelongsTo(() => MProjectStatus, { foreignKey: 'status_id' })
  projectStatus!: MProjectStatus

  @BelongsTo(() => MServiceLine, { foreignKey: 'service_line_id' })
  serviceLine!: MServiceLine
}
