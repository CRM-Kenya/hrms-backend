import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { BelongsTo, Column, DataType, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import EmployeeModuleAccess from './Employee_Module_Access'
import { MServiceLine } from './MServiceLine'
import { MServiceType } from './MServiceType'

@Table({
  tableName: 'employee_module_access_service_lines',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class EmployeeModuleAccessServiceLine extends CommonModelMasters {
  @ForeignKey(() => EmployeeModuleAccess)
  @Column
  emp_access_id: number

  @ForeignKey(() => MServiceLine)
  @Column
  service_line_id: number

  @ForeignKey(() => MServiceType)
  @Column
  service_type_id: number

  @Column({ type: DataType.DATE, defaultValue: DataType.NOW })
  created_at: Date

  @BelongsTo(() => EmployeeModuleAccess, { onDelete: 'CASCADE' })
  public employeeModuleAccess: EmployeeModuleAccess

  @BelongsTo(() => MServiceLine)
  public serviceLine: MServiceLine

  @BelongsTo(() => MServiceType)
  public serviceType: MServiceType
}
