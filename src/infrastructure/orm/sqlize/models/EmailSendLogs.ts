import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Column, Table, BelongsTo, DataType, ForeignKey } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Employee } from './Employee'
@Table({
    tableName: 'email_send_logs',
  schema: CRM_SCHEMA,
    timestamps: false,
})
export class EmailSendLogs extends CommonModel {
    @ForeignKey(() => Employee)
    @Column
    public send_by: number

     @Column
    public received_by: string

    @Column
    public email: string

    @Column
    public subject: string

    @Column
    public content_status: string

    @Column(DataType.NOW)
    public sent_at: number

    @BelongsTo(() => Employee,'send_by' )
    public sender: Employee
}
