import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Column, Table} from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'

@Table({
  tableName: 'm_airlines',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class MAirlines extends CommonModelMasters {
  @Column
  public name: string

  @Column
  public code: string

  @Column
  public is_active: boolean
}
