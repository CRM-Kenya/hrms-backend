import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Table, Column, DataType, HasMany } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { AssignSpaceDesignation } from './AssignSpaceDesignation'

@Table({
  tableName: 'm_space_category',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class MSpaceCategory extends CommonModelMasters {
  @Column({
    type: DataType.STRING(50),
    allowNull: false,
  })
  name!: string

  @Column({
    type: DataType.STRING(5),
    allowNull: false,
  })
  slug!: string

  @Column({
    type: DataType.TINYINT,
    defaultValue: 1,
  })
  is_active!: boolean

  @HasMany(() => AssignSpaceDesignation)
  assignSpaceDesignations!: AssignSpaceDesignation[]
}
