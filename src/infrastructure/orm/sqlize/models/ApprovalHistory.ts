import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import {
  Column,
  ForeignKey,
  Table,
  DataType,
  BelongsTo,
} from 'sequelize-typescript'
import { JobEstimation } from './JobEstimation'
import { Employee } from './Employee'
import { CommonModelMasters } from '../commonModel'

@Table({
  tableName: 'job_estimation_approval_history',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class ApprovalHistory extends CommonModelMasters {
  @ForeignKey(() => JobEstimation)
  @Column
  job_estimation_id: number

  @ForeignKey(() => Employee)
  @Column
  requestor_id: number

  @ForeignKey(() => Employee)
  @Column
  approver_id: number

  @Column
  remarks: string

  @Column
  history_date: Date

  @Column(DataType.ENUM('pending', 'approved', 'rejected'))
  status_id: string

  @BelongsTo(() => JobEstimation, 'job_estimation_id')
  jobEstimation: JobEstimation

  @BelongsTo(() => Employee, { foreignKey: 'requestor_id', as: 'requestor' })
  requestor: Employee

  @BelongsTo(() => Employee, { foreignKey: 'approver_id', as: 'approver' })
  approver: Employee
}
