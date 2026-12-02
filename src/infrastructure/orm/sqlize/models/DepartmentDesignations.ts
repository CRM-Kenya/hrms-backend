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
import { Designation } from './Designation'

@Table({
  tableName: 'department_designations',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class DepartmentDesignations extends Model {
  @ForeignKey(() => Department)
  @Column({
    type: DataType.INTEGER.UNSIGNED,
    allowNull: false,
    primaryKey: true,
  })
  department_id!: number

  @ForeignKey(() => Designation)
  @Column({
    type: DataType.INTEGER.UNSIGNED,
    allowNull: false,
    primaryKey: true,
  })
  designation_id!: number

  @BelongsTo(() => Department, { foreignKey: 'department_id' })
  department!: Department

  @BelongsTo(() => Designation, { foreignKey: 'designation_id' })
  designations!: Designation
}
