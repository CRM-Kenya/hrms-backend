import type { Announcement } from '@/infrastructure/orm/sqlize/models/Announcement'
import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'

/** The tables the Announcement use case reads and writes. */
export type TMySqlAnnouncementDataRepoPort = {
  announcement: typeof Announcement
  employee: typeof Employee
}
