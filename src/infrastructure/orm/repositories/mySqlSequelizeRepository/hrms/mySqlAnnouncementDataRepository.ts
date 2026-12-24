import { TMySqlAnnouncementDataRepoPort } from '@/application/port/mysql/hrms/mySqlAnnouncementDataRepoPort'
import { Announcement } from '@/infrastructure/orm/sqlize/models/Announcement'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'

export const mySqlAnnouncementDataRepository: TMySqlAnnouncementDataRepoPort = {
  announcement: Announcement,
  employee: Employee,
}
