import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { BelongsTo, Column, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { Organization } from './Organization'
import { MServiceLine } from './MServiceLine'

@Table({
  tableName: 'organization_service_line',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class OrganizationServiceLine extends CommonModelMasters {

  @ForeignKey(() => Organization)
  @Column
  organization_id: number


  @ForeignKey(() => MServiceLine)
  @Column
  service_line_id: number

   @BelongsTo(() => MServiceLine)
   public serviceLine: MServiceLine
  
  @BelongsTo(() => Organization)
  public organization: Organization
}
