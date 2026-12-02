import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Table, Column, ForeignKey, BelongsTo } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { CustomerOnboarding } from './CustomerOnboarding'

@Table({
  tableName: 'assign_customer_onboarding_attachment',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class AssignCustomerOnboardingAttachment extends CommonModelMasters {
  @Column
  id!: number

  @ForeignKey(() => CustomerOnboarding)
  @Column({ primaryKey: true })
  onboarding_id!: number

  @Column
  path: string

  @Column
  doc_for: string

  @Column
  year: string

  @BelongsTo(() => CustomerOnboarding, { foreignKey: 'onboarding_id' })
  onboarding!: CustomerOnboarding
}
