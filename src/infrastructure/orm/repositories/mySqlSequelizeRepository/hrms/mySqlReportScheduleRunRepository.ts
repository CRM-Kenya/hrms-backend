import { HrReportSchedule } from '@/infrastructure/orm/sqlize/models/HrReportSchedule'
import { HrReportAudit } from '@/infrastructure/orm/sqlize/models/HrReportAudit'
import type { TMySqlReportScheduleRunRepoPort } from '@/application/port/mysql/hrms/mySqlReportScheduleRunRepoPort'
import type { Transaction } from 'sequelize'

export const MySqlReportScheduleRunRepository: TMySqlReportScheduleRunRepoPort<Transaction> = {
  findActiveSchedules: (transaction) => HrReportSchedule.findAll({ where: { status: 'active' }, order: [['id', 'ASC']], transaction }),
  findScheduleById: (id, transaction) => HrReportSchedule.findByPk(id, { transaction }),
  markRun: async (id, run, transaction) => {
    await HrReportSchedule.increment('run_count', { by: 1, where: { id }, transaction })
    await HrReportSchedule.update({ last_run_on: run.day, last_run_status: run.status, last_run_message: run.message.slice(0, 255) }, { where: { id }, transaction })
  },
  addAudit: async (entry, transaction) => {
    await HrReportAudit.create({ action: entry.action, target_type: 'schedule', target_id: String(entry.id), target_name: entry.name, detail: entry.detail, actor_id: entry.actorId, created_by: entry.actorId } as never, { transaction })
  },
}
