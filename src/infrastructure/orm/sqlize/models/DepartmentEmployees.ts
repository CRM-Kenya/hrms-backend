import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import {
  Table,
  Column,
  ForeignKey,
  Model,
  BelongsTo,
  DataType,
} from 'sequelize-typescript'
import { Department } from './Department'
import { Employee } from './Employee'

@Table({
  tableName: 'department_employees',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class DepartmentEmployees extends Model {
  @ForeignKey(() => Department)
  @Column({
    type: DataType.INTEGER.UNSIGNED,
    allowNull: false,
    primaryKey: true,
  })
  department_id!: number

  @ForeignKey(() => Employee)
  @Column({
    type: DataType.INTEGER.UNSIGNED,
    allowNull: false,
    primaryKey: true,
  })
  employee_id!: number

  @BelongsTo(() => Department, { foreignKey: 'department_id' })
  department!: Department

  @BelongsTo(() => Employee, { foreignKey: 'employee_id' })
  employee!: Employee
}

