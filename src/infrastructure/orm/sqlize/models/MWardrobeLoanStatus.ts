import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Column, HasMany, Table } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { WardrobeLoan } from './WardrobeLoan'

@Table({
  tableName: 'm_wardrobe_loan_status',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class MWardrobeLoanStatus extends CommonModelMasters {
  @Column
  public name: string

  @Column
  public is_active: number

  @HasMany(() => WardrobeLoan)
  status: WardrobeLoan[]
}
