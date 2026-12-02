import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Column, Table } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'

@Table({
  tableName: 'm_wardrobe_loan_type',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class MWardrobeLoanType extends CommonModelMasters {
  @Column
  public name: string

  @Column
  public is_active: number
}
