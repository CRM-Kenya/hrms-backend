import { Op, Transaction } from 'sequelize'
import { mySqlExitActivityGeneratorRepoPort } from '@/application/port/mysql/hrms/mySqlExitActivityGeneratorRepoPort'
import { ExitActivity } from '@/infrastructure/orm/sqlize/models/ExitActivity'
import { ExitActivityExitMode } from '@/infrastructure/orm/sqlize/models/ExitActivityExitMode'
import { ExitRequestActivity } from '@/infrastructure/orm/sqlize/models/ExitRequestActivity'

export const MySqlExitActivityGeneratorRepository: mySqlExitActivityGeneratorRepoPort<Transaction> = {
  countTasksOfRequest: (exitRequestId, transaction) => ExitRequestActivity.count({ where: { exit_request_id: exitRequestId }, transaction }),

  findActivityIdsOfMode: async (exitModeId, transaction) => {
    const links = await ExitActivityExitMode.findAll({ where: { exit_mode_id: exitModeId }, transaction })
    return links.map((l) => l.exit_activity_id)
  },

  findActiveActivities: (ids, transaction) => ExitActivity.findAll({ where: { id: { [Op.in]: ids }, is_active: 1 }, order: [['id', 'ASC']], transaction }),

  createTasks: async (rows, transaction) => {
    await ExitRequestActivity.bulkCreate(rows, { transaction })
  },
}
