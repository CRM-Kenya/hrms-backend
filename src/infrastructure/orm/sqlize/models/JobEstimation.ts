import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import {
  BelongsTo,
  Column,
  ForeignKey,
  HasMany,
  Table,
} from 'sequelize-typescript'
import { CommonModel, CommonModelMasters } from '../commonModel'
import { SalesLead } from './SalesLead'
import { JobEstimationStatus } from './JobEstimationStatus'
import { Employee } from './Employee'
import { Contact } from './Contact'
import { Customer } from './Customer'
import { Proposal } from './Proposal'
import { ApprovalHistory } from './ApprovalHistory'
import { AppointedDesignation } from './AppointedDesignation'
import { JobEstimationVendor } from './JobEstimationVendor'

@Table({
  tableName: 'job_estimation',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class JobEstimation extends CommonModel {
  @ForeignKey(() => SalesLead)
  @Column
  saleslead_id: number

  @ForeignKey(() => Proposal)
  @Column
  proposal_id: number

  @Column
  from_date: Date

  @Column
  to_date: Date

  @Column
  remarks: string

  @Column
  total_costs: number

  @Column
  total_hours: number

  @Column
  proposed_fees: number

  @Column
  approved_fees: number

  @Column
  recoverability: number

  @Column
  contact_id: number

  @Column
  customer_id: number

  @Column
  code: string

  @Column
  ref_no: string

  @ForeignKey(() => JobEstimationStatus)
  @Column
  status_id!: number

  @Column
  is_active: number

  @Column
  is_vendor: number

  @Column
  is_disbursement: number

  @ForeignKey(() => Employee)
  @Column
  approved_by: number

  @Column
  public approved_at: Date

  @BelongsTo(() => Employee, {
    foreignKey: 'created_by',
    as: 'estimatedByEmployee',
  })
  public createdByEmployee: Employee

  @BelongsTo(() => Employee, {
    foreignKey: 'approved_by',
    as: 'approvedByEmployee',
  })
  public approvedByEmployee: Employee

  @BelongsTo(() => Employee, {
    foreignKey: 'updated_by',
    as: 'updatedByEmployee',
  })
  public updatedByEmployee: Employee
  @BelongsTo(() => SalesLead, 'saleslead_id')
  public salesLead: SalesLead
  @BelongsTo(() => Contact, 'contact_id')
  public contact: Contact
  @BelongsTo(() => Customer, 'customer_id')
  public customer: Customer
  @BelongsTo(() => JobEstimationStatus, 'status_id')
  public jobEstimationStatus: JobEstimationStatus
  @BelongsTo(() => Proposal, 'proposal_id')
  public proposal: Proposal
  @HasMany(() => ApprovalHistory)
  public approvalHistory: ApprovalHistory[]
  @HasMany(() => AppointedDesignation)
  public appointedDesignations: AppointedDesignation[]
  @HasMany(() => JobEstimationVendor)
  public jobEstimationVendor: JobEstimationVendor[]
}
