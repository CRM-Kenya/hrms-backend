import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import {
  Table,
  Column,
  ForeignKey,
  BelongsTo,
  DataType,
  CreatedAt,
  UpdatedAt,
  HasMany,
} from 'sequelize-typescript'
import { Employee } from './Employee'
import { CommonModelMasters } from '../commonModel'
import { MWardrobeLoanType } from './MWardrobeLoanType'
import { MWardrobeLoanStatus } from './MWardrobeLoanStatus'
import { WardrobeLoanPayment } from './WardrobeLoanPayment'
import { WardrobeLoanApprovers } from './WardrobeLoanApprovers'

@Table({
  tableName: 'wardrobe_loan',
  schema: CRM_SCHEMA,
  timestamps: true,
})
export class WardrobeLoan extends CommonModelMasters {
  @Column({ primaryKey: true, autoIncrement: true })
  id!: number

  @ForeignKey(() => Employee)
  @Column
  emp_id!: number

  @ForeignKey(() => MWardrobeLoanType)
  @Column
  req_id!: number

  @Column
  requested_amount!: number

  @Column
  reason!: string

  @Column
  remarks?: string

  @Column
  no_of_installments?: number

  @Column
  effective_month?: string

  @Column
  effective_month_end?: string

  @ForeignKey(() => Employee)
  @Column
  approved_by?: number

  @ForeignKey(() => Employee)
  @Column
  rejected_by?: number

  @ForeignKey(() => MWardrobeLoanStatus)
  @Column
  status_id!: number

  @Column
  consent!: number

  @Column
  code: string

  @Column(DataType.NOW)
  @CreatedAt
  public created_at: Date

  @Column(DataType.NOW)
  @UpdatedAt
  public updated_at: number

  @BelongsTo(() => Employee, { foreignKey: 'emp_id', as: 'requestedBy' })
  requestedBy!: Employee

  @BelongsTo(() => MWardrobeLoanType, {
    foreignKey: 'req_id',
    as: 'wardrobeLoanType',
  })
  wardrobeLoanType!: MWardrobeLoanType

  @BelongsTo(() => Employee, { foreignKey: 'approved_by', as: 'approvedBy' })
  approvedBy?: Employee

  @BelongsTo(() => Employee, { foreignKey: 'rejected_by', as: 'rejectedBy' })
  rejectedBy?: Employee

  @BelongsTo(() => MWardrobeLoanStatus, {
    foreignKey: 'status_id',
    as: 'status',
  })
  status!: MWardrobeLoanStatus

  @HasMany(() => WardrobeLoanPayment)
  wardrobeLoanPayment: WardrobeLoanPayment[];

  @BelongsTo(() => Employee, {
      foreignKey: 'approved_by_hr',
      as: 'approvedByHr',
    })
    approvedByHr?: Employee
  
    @BelongsTo(() => Employee, {
      foreignKey: 'approved_by_account_dept',
      as: 'approvedByAccountDept',
    })
    approvedByAccountDept?: Employee
  
    @BelongsTo(() => Employee, {
      foreignKey: 'approved_by_partner',
      as: 'approvedByPartner',
    })
    approvedByPartner?: Employee
  
    @BelongsTo(() => Employee, {
      foreignKey: 'approved_by_manager',
      as: 'approvedByManager',
    })
    approvedByManager?: Employee
  
    @BelongsTo(() => MWardrobeLoanStatus, {
      foreignKey: 'status_by_account_dept',
      as: 'statusByAccountDept',
    })
    statusBySupervisor!: MWardrobeLoanStatus
  
    @BelongsTo(() => MWardrobeLoanStatus, {
      foreignKey: 'status_by_manager',
      as: 'statusByManager',
    })
    statusByManager!: MWardrobeLoanStatus
  
    @BelongsTo(() => MWardrobeLoanStatus, {
      foreignKey: 'status_by_partner',
      as: 'statusByPartner',
    })
    statusByPartner!: MWardrobeLoanStatus

    @BelongsTo(() => MWardrobeLoanStatus, {
      foreignKey: 'status_by_hr',
      as: 'statusByHr',
    })
    statusByHr!: MWardrobeLoanStatus
  
    @HasMany(() => WardrobeLoanApprovers)
    public wardrobeLoanApprovers: WardrobeLoanApprovers[]
}
