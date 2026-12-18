import { Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'

@Table({ tableName: 'hr_cp_role_competencies', timestamps: true, underscored: true })
export class CpRoleCompetency extends CommonModel {
  @Column({ type: DataType.INTEGER, allowNull: false })
  department_id: number

  @Column({ type: DataType.INTEGER, allowNull: false })
  job_role_id: number

  @Column({ type: DataType.INTEGER, allowNull: false })
  competency_id: number

  @Column({ type: DataType.TINYINT, allowNull: false })
  proficiency_level: number

  @Column({ type: DataType.ENUM('low', 'medium', 'high'), allowNull: false, defaultValue: 'medium' })
  severity: 'low' | 'medium' | 'high'

  @Column({ type: DataType.INTEGER, allowNull: false, defaultValue: 0 })
  days_to_acquire: number
}
