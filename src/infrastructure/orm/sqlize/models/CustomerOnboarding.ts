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
import { AssignCustomerOnboardingAttachment } from './AssignCustomerOnboardingAttachment'
import { AssignProposalOnboardingAttachment } from './AssignProposalOnboardingAttachment'

@Table({
  tableName: 'customer_onboarding',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class CustomerOnboarding extends CommonModelMasters {
  @ForeignKey(() => Customer)
  @Column({ primaryKey: true })
  customer_id!: number

  @ForeignKey(() => MServiceLine)
  @Column({ primaryKey: true })
  service_line_id!: number

  @Column
  is_mail_send: string

  @Column
  is_appointment_sign: string

  @Column
  is_kyc: string

  @Column
  is_professional_clearance: string

  @Column
  is_eng_sign: string

  @Column
  is_background_check: string

  @Column
  is_terminate: string
  
  @Column
  is_active: number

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

  @HasMany(() => AssignProposalOnboardingAttachment, {
    foreignKey: 'onboarding_id',
  })
  public onBoardingAttach: AssignCustomerOnboardingAttachment[]

    @HasMany(() => AssignProposalOnboardingAttachment)
    public proposalAttach: AssignProposalOnboardingAttachment[]
}
