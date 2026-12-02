import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import {
  BelongsTo,
  Column,
  DataType,
  ForeignKey,
  HasMany,
  Table,
  UpdatedAt,
} from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { Customer } from './Customer'
import { Employee } from './Employee'
import { MServiceLine } from './MServiceLine'
import { AssignCustomerExitAttachment } from './AssignCustomerExitAttachment'

@Table({
  tableName: 'customer_exit_process',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class CustomerExitProcess extends CommonModelMasters {
  @ForeignKey(() => Customer)
  @Column({ primaryKey: true })
  customer_id!: number

  @ForeignKey(() => MServiceLine)
  @Column({ primaryKey: true })
  service_line_id!: number

  @Column
  is_resignation_letter: string

  @Column
  is_finance_email: string

  @Column
  is_partner_email: string

  @Column
  is_professional_clearance: string

  @Column
  service_fees: string

  @Column
  reason: string

  @Column
  incoming_auditor_name: string
  
  @Column
  is_partner_approval: string

  @Column
  approved_by: string

  @Column
  approved_at: Date

  @Column
  date_of_resignation: string


  @Column
  public created_at: Date

  @Column(DataType.NOW)
  @UpdatedAt
  public updated_at: Date

  @Column
  public created_by: number

  @Column
  public updated_by?: number

  @BelongsTo(() => Customer, { foreignKey: 'customer_id' })
  Customers!: Customer

  @BelongsTo(() => MServiceLine, { foreignKey: 'service_line_id' })
  serviceLine!: MServiceLine

  @BelongsTo(() => Employee, { foreignKey: 'created_by' })
  createdByEmployee!: Employee

  @BelongsTo(() => Employee, { foreignKey: 'updated_by' })
  updatedByEmployee!: Employee

   @HasMany(() => AssignCustomerExitAttachment)
    public onBoardingAttach: AssignCustomerExitAttachment[]
}
