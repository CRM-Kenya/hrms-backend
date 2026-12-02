import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { 
    Column, 
    DataType, 
    HasMany, 
    Table 
  } from 'sequelize-typescript';
  import { CommonModelMasters } from '../commonModel';
  import { NotificationEmpStatus } from './NotificationEmpStatus';
  
  @Table({
    tableName: 'notification_status',
  schema: CRM_SCHEMA,
    timestamps: false,
  })
  export class MNotificationStatus extends CommonModelMasters {
    
    @Column({
      type: DataType.STRING,
      allowNull: false,
    })
    public name!: string;
  
    @Column({
      type: DataType.INTEGER,
      allowNull: false,
      defaultValue: 1, 
    })
    public is_active!: number;
  
    @HasMany(() => NotificationEmpStatus, { foreignKey: 'status_id', as: 'notifications' })
    public notifications!: NotificationEmpStatus[];
  }
  