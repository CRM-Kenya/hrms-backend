import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Column, Table } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'

@Table({
  tableName: 'm_category_template',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class CategoryTemplate extends CommonModelMasters {
  @Column({
    allowNull: false,
    type: 'VARCHAR(255)',
  })
  name: string
  @Column
  public is_active: number
}
