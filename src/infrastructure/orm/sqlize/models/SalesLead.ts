import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import {
  Table,
  Column,
  ForeignKey,
  BelongsTo,
  HasMany,
  DataType,
} from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import {
  Client_Type,
  GoNoGo_Client_Type,
  GoNoGo_Tools_Probability,
  Lead_Source,
} from '@/infrastructure/configs/constants/enums'
import { Customer } from './Customer'
import { Contact } from './Contact'
import { Employee } from './Employee'
import { MExternalSource } from './MExternalSource'
import { Currency } from './Currency'
import { MServiceLine } from './MServiceLine'
import { MServiceType } from './MServiceType'
import { MIndustryType } from './MIndustryType'
import { LeadStatus } from './LeadStatus'
import { Customer_Contact_Details } from './Customer_Contact_Details'
import { JobEstimation } from './JobEstimation'
import { SalesLead_FollowUps } from './SalesLead_FollowUps'
import { MSubServiceType } from './MSubServiceType'
import { Organization } from './Organization'

@Table({
  tableName: 'saleslead',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class SalesLead extends CommonModel {
  @ForeignKey(() => Customer_Contact_Details)
  @Column(DataType.NOW)
  lead_date!: Date
  @ForeignKey(() => Employee)
  @Column
  lead_owner!: number
  @ForeignKey(() => MIndustryType)
  @Column
  industry_id!: number

  @Column
  client_type!: Client_Type

  @Column
  enquiry_details?: string

  @Column
  code: string

  @Column
  budget_value?: string
  @ForeignKey(() => Currency)
  @Column
  currency_id!: number
  @ForeignKey(() => LeadStatus)
  @Column
  lead_status_id!: number
  @ForeignKey(() => JobEstimation)
  @Column
  job_estimation_id: number

  @ForeignKey(() => MServiceLine)
  @Column
  service_line_id!: number
  @ForeignKey(() => MServiceType)
  @Column
  service_type_id!: number
  @ForeignKey(() => MSubServiceType)
  @Column
  sub_servicetype_id?: number
  @Column
  lead_source!: Lead_Source
  @ForeignKey(() => MExternalSource)
  @Column
  lead_source_external_id?: number
  @ForeignKey(() => Customer)
  @Column
  lead_source_existing_client_id?: number

  @Column
  lead_source_internal_id?: number

  @Column
  @ForeignKey(() => Customer)
  customer_id?: number
  @ForeignKey(() => Contact)
  @Column
  contact_id?: number
  @Column
  customer_first_contact_id?: number
  @Column
  customer_second_contact_id?: number

  @Column
  purchasing_opportunity?: GoNoGo_Tools_Probability

  @Column
  can_win_opportunity?: GoNoGo_Tools_Probability

  @Column
  gng_client_type?: GoNoGo_Client_Type

  @Column
  is_active: number

  @Column
  ubo_check: number

  @Column
  organization_id: number

  @Column
  irc: number

  @BelongsTo(() => Customer, {
    foreignKey: 'customer_id',
    as: 'customerDetail',
  })
  public customerDetail: Customer
  @BelongsTo(() => Customer, {
    foreignKey: 'lead_source_existing_client_id',
    as: 'existingClient',
  })
  public existingClient: Customer
  @BelongsTo(() => Contact, {
    foreignKey: 'contact_id',
    as: 'contactDetail',
  })
  public contactDetail: Contact
  @BelongsTo(() => Employee, { foreignKey: 'lead_owner', as: 'leadOwner' })
  public ownerDetail: Employee

  @BelongsTo(() => Employee, {
    foreignKey: 'created_by',
    as: 'createdByEmployee',
  })
  public createdByEmployee: Employee

  @BelongsTo(() => Employee, {
    foreignKey: 'updated_by',
    as: 'updatedByEmployee',
  })
  public updatedByEmployee: Employee

  @BelongsTo(() => Employee, {
    foreignKey: 'lead_source_internal_id',
    as: 'internalSourceEmployeeDetail',
  })
  public internalSourceEmployeeDetail: Employee

  @BelongsTo(() => MExternalSource, {
    foreignKey: 'lead_source_external_id',
    as: 'externalSourceDetail',
  })
  public externalSourceDetail: MExternalSource

  @BelongsTo(() => Currency)
  public salesLeadCurrency: Currency
  @BelongsTo(() => MServiceLine)
  public serviceLine: MServiceLine
  @BelongsTo(() => MServiceType)
  public salesLeadServiceType: MServiceType
  @BelongsTo(() => MSubServiceType)
  public subServiceType: MSubServiceType
  @BelongsTo(() => MIndustryType)
  public industryType: MIndustryType
  @BelongsTo(() => LeadStatus)
  public salesLeadStatus: LeadStatus
  @BelongsTo(() => Organization ,{
    foreignKey: 'organization_id',
    as: 'organization',
  })
  public organization: Organization

  @BelongsTo(() => Customer_Contact_Details, {
    foreignKey: 'customer_first_contact_id',
    as: 'firstContact',
  })
  public firstContact: Customer_Contact_Details

  @BelongsTo(() => Customer_Contact_Details, {
    foreignKey: 'customer_second_contact_id',
    as: 'secondContact',
  })
  public secondContact: Customer_Contact_Details

  @BelongsTo(() => JobEstimation, {
    foreignKey: 'job_estimation_id',
    as: 'jobEstimation',
  })
  public jobEstimation: JobEstimation

  @HasMany(() => SalesLead_FollowUps)
  public followup!: SalesLead_FollowUps
  
}
