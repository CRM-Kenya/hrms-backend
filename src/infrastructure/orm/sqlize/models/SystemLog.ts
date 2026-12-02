import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import {
    Column,
    Table,
    BelongsTo,
    ForeignKey,
    DataType,
    CreatedAt,
} from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { Employee } from './Employee'

@Table({
    tableName: 'system_log',
  schema: CRM_SCHEMA,
    timestamps: false,
})
export class SystemLog extends CommonModelMasters {
    @ForeignKey(() => Employee)
    @Column
    public employee_id?: number

    @Column
    public action!: string

    @Column
    public module!: string

    @Column
    public method!: string

    @Column
    public url!: string

    @Column(DataType.TEXT)
    public request_data?: string

    @Column
    public ip_address?: string

    @Column
    public status_code?: number

    @Column(DataType.NOW)
    @CreatedAt
    public created_at!: Date

    @BelongsTo(() => Employee, 'employee_id')
    public employee?: Employee
}
