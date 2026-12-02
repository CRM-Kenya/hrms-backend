import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Table, Column, DataType, HasMany } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { MProjectStatusServiceLine } from './MProjectStatusServiceLine'
import { Project } from './Project'

@Table({
  tableName: 'm_project_status',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class MProjectStatus extends CommonModelMasters {
  @Column({
    type: DataType.STRING(50),
    allowNull: false,
  })
  name!: string

  @Column({
    type: DataType.TINYINT,
    defaultValue: 1,
  })
  is_active!: boolean

  @Column({
    type: DataType.TINYINT,
    allowNull: false,
    defaultValue: 1,
  })
  is_in_task!: boolean

  @HasMany(() => Project)
  projects!: Project[]

  @HasMany(() => MProjectStatusServiceLine, { foreignKey: 'status_id' })
  projectStatusServiceLines!: MProjectStatusServiceLine[]
}
