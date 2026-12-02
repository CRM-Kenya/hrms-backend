import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Column, HasMany, Table } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { JobEstimation } from './JobEstimation';

@Table({ tableName: 'm_jobestimation_status',
  schema: CRM_SCHEMA, timestamps: false })
export class JobEstimationStatus extends CommonModelMasters {
  @Column
  name: string

  @Column
  public is_active: number

  @HasMany(() => JobEstimation)
  jobEstimations: JobEstimation[];
}
