import type { Transaction } from 'sequelize'
import { PfAppraisal } from '@/infrastructure/orm/sqlize/models/PfAppraisal'
import { PfCycle } from '@/infrastructure/orm/sqlize/models/PfCycle'
import { PfReview } from '@/infrastructure/orm/sqlize/models/PfReview'
import type { TMySqlPerformanceCalibrationRepoPort } from '@/application/port/mysql/hrms/mySqlPerformanceCalibrationRepoPort'
import { listHrAdminIds } from './hrAdminAccess'

export const MySqlPerformanceCalibrationRepository: TMySqlPerformanceCalibrationRepoPort<Transaction> = {
  findAppraisalById: (id, transaction) => PfAppraisal.findByPk(id, { transaction }),
  findCompletedAppraisals: (cycleId, transaction) => PfAppraisal.findAll({ where: { cycle_id: cycleId, status: 'completed' }, order: [['id', 'ASC']], limit: 2000, transaction }),
  findCycleById: (id, transaction) => PfCycle.findByPk(id, { transaction }),
  findCompletedReview: (cycleId, employeeId, transaction) => PfReview.findOne({ where: { cycle_id: cycleId, employee_id: employeeId, status: 'Completed' }, transaction }),
  findAdminIds: (organizationId, transaction) => listHrAdminIds(transaction, organizationId ?? undefined),
  saveAppraisal: async (appraisal, transaction) => {
    await appraisal.save({ transaction })
  },
  saveReview: async (review, transaction) => {
    await review.save({ transaction })
  },
}
