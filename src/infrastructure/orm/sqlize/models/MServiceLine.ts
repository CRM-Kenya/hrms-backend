import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Column, HasMany, Table } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { Project } from './Project'
import { SalesLead } from './SalesLead'
import { ServiceLineDepartment } from './ServiceLineDepartment'
import { ServiceLineIncharge } from './ServiceLineIncharge'

@Table({
  tableName: 'm_serviceline',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class MServiceLine extends CommonModelMasters {
  @Column
  public name: string

  @Column
  public code: number

  @Column
  public short_code: string

  @Column
  public is_active: number

  @HasMany(() => Project)
  public projects: Project[]

  @HasMany(() => SalesLead)
  salesleads: SalesLead[]

  @HasMany(() => ServiceLineDepartment)
  departments: ServiceLineDepartment[]

  @HasMany(() => ServiceLineIncharge)
  incharges: ServiceLineIncharge[]
  @HasMany(() => ServiceLineIncharge)
  service_type: ServiceLineIncharge
}
