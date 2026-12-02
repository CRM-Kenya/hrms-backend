import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import {
  Column,
  ForeignKey,
  Table,
  DataType,
  BelongsTo,
} from 'sequelize-typescript'
import { JobEstimation } from './JobEstimation'
import { CommonModelMasters } from '../commonModel'
import { Designation } from './Designation'
import { MJobRoles } from './MJobRoles'

@Table({
  tableName: 'job_estimation_appointed_designation',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class AppointedDesignation extends CommonModelMasters {
  @ForeignKey(() => JobEstimation)
  @Column
  job_estimation_id: number

  @Column
  designation_id: number

  @Column
  job_role_id: number

  @Column
  no_of_resources: number

  @Column
  total_time: number

  @Column(DataType.STRING(50))
  total_time_hours: string

  @Column
  rate: number

  @Column(DataType.ENUM('weekly', 'hourly', 'monthly'))
  time_flag: string

  @Column(DataType.FLOAT)
  total_amount: number

  @BelongsTo(() => JobEstimation, 'job_estimation_id')
  jobEstimation: JobEstimation

  @BelongsTo(() => Designation, 'designation_id')
  designation: Designation

  @BelongsTo(() => MJobRoles, 'job_role_id')
  jobRole: MJobRoles
}
