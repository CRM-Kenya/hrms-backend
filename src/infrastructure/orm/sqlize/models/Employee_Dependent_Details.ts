import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Gender } from '@/infrastructure/configs/constants/enums'
import {  CommonModelMasters } from '@/infrastructure/orm/sqlize/commonModel'
import { Column, DataType, Table } from 'sequelize-typescript'

@Table({
    tableName: 'employee_dependent_details',
  schema: CRM_SCHEMA,
    timestamps: false,
})
export class Employee_Dependent_Details extends CommonModelMasters {
  @Column
  public dependent_name?: string

  @Column
  public dep_dob?: string

  @Column
  public dep_relation?: string

  @Column
  public dep_gender?: Gender

  @Column
  public dep_nationality_id?: number

  /** Which Family-tab section the row belongs to */
  @Column({ type: DataType.ENUM('dependant', 'family', 'next_of_kin'), allowNull: false, defaultValue: 'dependant' })
  detail_type: 'dependant' | 'family' | 'next_of_kin'

  /** Title */
  @Column({ type: DataType.STRING(20), allowNull: true })
  title: string | null

  /** Surname */
  @Column({ type: DataType.STRING(50), allowNull: true })
  surname: string | null

  /** First Name */
  @Column({ type: DataType.STRING(50), allowNull: true })
  first_name: string | null

  /** Email */
  @Column({ type: DataType.STRING(150), allowNull: true })
  email: string | null

  /** Address */
  @Column({ type: DataType.TEXT, allowNull: true })
  address: string | null

  /** Phone number incl. dial code */
  @Column({ type: DataType.STRING(20), allowNull: true })
  phone_number: string | null

  @Column
  public employee_id!: number

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number

  @Column({ type: DataType.DATE, allowNull: true })
  created_at: Date | null

  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  created_by: number | null

  @Column({ type: DataType.DATE, allowNull: true })
  updated_at: Date | null

  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  updated_by: number | null
}
