import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { 
    BelongsTo, 
    Column, 
    ForeignKey, 
    Table, 
    DataType, 
    HasMany
  } from 'sequelize-typescript';
  import { CommonModelMasters } from '../commonModel';
  import { Employee } from './Employee';
  import { MNotificationStatus } from './MNotificationStatus';
  import {Notifications} from './Notifications'
  
  @Table({
    tableName: 'notification_emp_status',
  schema: CRM_SCHEMA,
    timestamps: false,
  })
  export class NotificationEmpStatus extends CommonModelMasters {
    
    @ForeignKey(() => Employee)
    @Column(DataType.INTEGER.UNSIGNED)
    public emp_id!: number;
  
    @BelongsTo(() => Employee, { foreignKey: 'emp_id', as: 'employee' })
    public employee!: Employee;
  
    @ForeignKey(() => MNotificationStatus)
    @Column(DataType.INTEGER.UNSIGNED)
    public status_id!: number;
  
    @BelongsTo(() => MNotificationStatus, { foreignKey: 'status_id', as: 'status' })
    public status!: MNotificationStatus;
  
    @ForeignKey(() => Notifications) 
    @Column(DataType.INTEGER.UNSIGNED)
    public notification_id!: number;
    
    @BelongsTo(() => Notifications, { foreignKey: 'notification_id', as: 'notification' })  
  public notification!: Notifications;

  }
  