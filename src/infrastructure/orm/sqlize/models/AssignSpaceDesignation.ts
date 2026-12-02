import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Table, Column, ForeignKey, BelongsTo } from 'sequelize-typescript'
import { Designation } from './Designation'
import { CommonModelMasters } from '../commonModel'
import { MSpaceCategory } from './MSpaceCategory'

@Table({
  tableName: 'assign_space_designation',
  schema: CRM_SCHEMA,
  timestamps: false,
  indexes: [
    {
      unique: true,
      fields: ['designation_id', 'category_id'],
    },
  ],
})
export class AssignSpaceDesignation extends CommonModelMasters {
  @Column
  id!: number

  @ForeignKey(() => Designation)
  @Column({ primaryKey: true })
  designation_id!: number

  @ForeignKey(() => MSpaceCategory)
  @Column
  category_id!: number

  @BelongsTo(() => Designation, { foreignKey: 'designation_id' })
  designation!: Designation

  @BelongsTo(() => MSpaceCategory, { foreignKey: 'category_id' })
  MSpaceCategory!: MSpaceCategory
}
