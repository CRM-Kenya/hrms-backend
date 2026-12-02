import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { BelongsTo, Column, DataType, ForeignKey, Table } from 'sequelize-typescript';
import { CommonModelMasters } from '../commonModel';
import { CategoryTemplate } from './CategoryTemplate';
import { MProjectStatus } from './MProjectStatus';
import { LeadStatus } from './LeadStatus';
import { MServiceLine } from './MServiceLine';
import { Module } from './Module'

@Table({
  tableName: 'templates',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class Template extends CommonModelMasters {
  @Column
  public name: string;

  @Column
  public subject: string;

  @Column
  public sub_category: string;

  @Column
  public template: string;

  @Column
  public created_at: Date;

  @Column
  public created_by: number;

  @Column
  public updated_at: Date;

  @Column
  public updated_by: number;

  @Column
  public template_for: string;

  @ForeignKey(() => MServiceLine)
  @Column
  public service_line_id?: number;

  @ForeignKey(() => CategoryTemplate)
  @Column
  public category_id?: number;

  @ForeignKey(() => LeadStatus)
  @Column
  public saleslead_status_id?: number;

  @ForeignKey(() => MProjectStatus)
  @Column
  public project_status_id?: number;

  @BelongsTo(() => CategoryTemplate)
  public category: CategoryTemplate;

  @BelongsTo(() => LeadStatus)
  public salesLeadStatus: LeadStatus;

  @BelongsTo(() => MProjectStatus)
  public projectStatus: MProjectStatus;

  @BelongsTo(() => MServiceLine)
  public serviceLine: MServiceLine;

  // ---- HRMS (CRM_HRMS_CONSOLIDATED_DATABASE_WORKBOOK) ----
  /** HRMS module the template belongs to */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  module_id: number | null

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number

  @BelongsTo(() => Module, 'module_id')
  module: Module
}
