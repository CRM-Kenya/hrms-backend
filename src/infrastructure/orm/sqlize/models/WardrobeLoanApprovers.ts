import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { BelongsTo, Column, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { Employee } from './Employee'
import { WardrobeLoan } from './WardrobeLoan'

@Table({
  tableName: 'wardrobe_loan_approvers',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class WardrobeLoanApprovers extends CommonModelMasters {
  @ForeignKey(() => Employee)
  @Column
  public approver_id: number

  @ForeignKey(() => WardrobeLoan)
  @Column
  public wardrobe_loan_id: number

  @Column
  public is_active: number
  
  @BelongsTo(() => WardrobeLoan, { foreignKey: 'wardrobe_loan_id' })
  public query: WardrobeLoan

  @BelongsTo(() => Employee, { foreignKey: 'approver_id', as: 'employee' })
  public approver: Employee
}
