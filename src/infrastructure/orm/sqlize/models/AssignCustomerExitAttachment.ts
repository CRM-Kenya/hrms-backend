import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Table, Column, ForeignKey, BelongsTo } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { CustomerExitProcess } from './CustomerExitProcess'

@Table({
  tableName: 'assign_customer_exit_process_attachment',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class AssignCustomerExitAttachment extends CommonModelMasters {
  @Column
  id!: number

  @ForeignKey(() => CustomerExitProcess)
  @Column({ primaryKey: true })
  exit_process_id!: number

  @Column
  path: string

  @Column
  doc_for: string

  @BelongsTo(() => CustomerExitProcess, { foreignKey: 'exit_process_id' })
  exitProcess!: CustomerExitProcess
}
