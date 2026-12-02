import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Table, Column, ForeignKey, DataType } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { JobEstimation } from './JobEstimation'

@Table({
  tableName: 'job_estimation_vendor',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class JobEstimationVendor extends CommonModelMasters {
  @ForeignKey(() => JobEstimation)
  @Column
  job_estimation_id: number

  @Column(DataType.FLOAT)
    total_amount: number

  @Column
  name: string

  @Column
  remarks: string
}
