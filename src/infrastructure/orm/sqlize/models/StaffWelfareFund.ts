import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Column, DataType, Table } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'

@Table({
  tableName: 'm_staff_welfare_fund',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class StaffWelfareFund extends CommonModelMasters {
  @Column(DataType.DECIMAL(18, 6))
  public welfare_fund: number

  @Column(DataType.STRING(10))
  public effective_month: string

  @Column(DataType.DATE)
  public created_at: Date

  @Column
  public created_by: number
}
