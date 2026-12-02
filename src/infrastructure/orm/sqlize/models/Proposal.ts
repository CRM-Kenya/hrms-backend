import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import {
  BelongsTo,
  Column,
  ForeignKey,
  HasMany,
  Table,
} from 'sequelize-typescript'
import { JobEstimation } from './JobEstimation'
import { CommonModelMasters } from '../commonModel'
import { Employee } from './Employee'
import { ProposalStatus } from './ProposalStatus'
import { EngagementStatus } from './EngagementStatus'
import { Contact } from './Contact'
import { Customer } from './Customer'
import { PaymentTerm } from './PaymentTerm'
import { Project } from './Project'
import { Continuous_Engagement_Status } from './Continuous_Engagement_Status'
import { Organization } from './Organization'
import { AssignProposalProject } from './AssignProposalProject'
import { MServiceLine } from './MServiceLine'
import { Customer_Contact_Details } from './Customer_Contact_Details'
import { ProposalRejectReason } from './ProposalRejectReason'
@Table({
  tableName: 'proposal',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class Proposal extends CommonModelMasters {
  @ForeignKey(() => JobEstimation)
  @Column
  job_estimation_id: number

  @ForeignKey(() => Organization)
  @Column
  organization_id: number

  @ForeignKey(() => Project)
  @Column
  project_id: number

  @Column
  proposal_template_id: number

  @Column
  engagement_template_id: number

  @Column
  continuous_template_id: number

  @ForeignKey(() => ProposalStatus)
  @Column
  proposal_status_id: number

  @ForeignKey(() => EngagementStatus)
  @Column
  engagement_status_id: number

  @ForeignKey(() => Continuous_Engagement_Status)
  @Column
  continuous_engagement_status_id: number

  @Column
  sub_projects: number

  @Column
  scope: string

  @Column
  proposal_year: number
  @Column
  proposal_month: number

  @Column
  proposed_fees: number

  @Column
  approved_fees: number

  @Column
  agreed_fees: number

  @Column
  recoverability: number

  @Column
  proposal_date: string

  @Column
  created_at: string

  @ForeignKey(() => Employee)
  @Column
  created_by: number

  @Column
  updated_at: string

  @Column
  contact_id: number

  @ForeignKey(() => Customer)
  @Column
  customer_id: number

  @ForeignKey(() => Customer)
  @Column
  client_id: number

  @Column
  updated_by: number

  @Column
  is_partner_approval: boolean

  @Column
  total_costs:number

  @Column
  code: string

  @Column
  ref_no: string

  @Column
  is_active: number
  @ForeignKey(() => MServiceLine)

  
  @Column
  service_line_id: number


  @ForeignKey(() => ProposalStatus)
  @Column
  project_pending_status: number

  @Column
  customer_first_contact_id?: number
  @Column
  customer_second_contact_id?: number

  @Column
  generated_ppt_url?: string

  @Column
  engagement_file_url?: string

  @Column
  continues_eng_file_url?: string

  @Column
  reason_for_reject?: string

  @Column
  other_reason?: string

  @Column
  generated_pdf_url?: string

  @BelongsTo(() => JobEstimation, 'job_estimation_id')
  jobEstimation: JobEstimation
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
  // @BelongsTo(() => ProposalStatus)
  // public proposalStatus: ProposalStatus
  @BelongsTo(() => ProposalStatus, 'proposal_status_id')
  public proposalStatus: ProposalStatus
  @BelongsTo(() => Contact, 'contact_id')
  public contact: Contact
  @BelongsTo(() => Customer, {
    foreignKey: 'customer_id',
    as: 'customer',
  })
  public customer: Customer
  @BelongsTo(() => EngagementStatus, 'engagement_status_id')
  public engagementStatus: EngagementStatus
  @BelongsTo(() => Continuous_Engagement_Status, {
    foreignKey: 'continuous_engagement_status_id',
  })
  public continuousStatus: Continuous_Engagement_Status
  @BelongsTo(() => Customer, {
    foreignKey: 'client_id',
    as: 'client',
  })
  public client: Customer
  @BelongsTo(() => Project, { foreignKey: 'project_id' })
  public project: Project
  @HasMany(() => PaymentTerm, 'proposal_id')
  public paymentTerms: PaymentTerm[]
  @BelongsTo(() => Organization, 'organization_id')
  organization: Organization

  @BelongsTo(() => MServiceLine, { foreignKey: 'service_line_id' })
  public serviceLine: MServiceLine

  @BelongsTo(() => ProposalStatus, { foreignKey: 'project_pending_status' })
  public projectPending: ProposalStatus

  @HasMany(() => AssignProposalProject, 'proposal_id')
  public assignProject: AssignProposalProject[]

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

  @HasMany(() => ProposalRejectReason, 'proposal_id')
  public rejectReasons: ProposalRejectReason[]
}
