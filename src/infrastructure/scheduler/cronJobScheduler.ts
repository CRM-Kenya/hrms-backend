import * as cron from 'node-cron'
import { logger } from '@/infrastructure/helpers/logger'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import { leaveScheduledNotificationsUseCase } from '@/application/useCase/leaveRequestUseCase'
import { leaveDeps } from '@/interface/controller/hrms/leaveDeps'
import { processDueExitsUseCase } from '@/application/useCase/hrms/exitRequestUseCase'
import { exitDeps } from '@/interface/controller/hrms/exitRequestController'
import { getKenyaTime } from '@/application/utils/common/date'

/**
 * HRMS cron job scheduler (times use `Africa/Nairobi` — Kenya, EAT).
 * - HRMS leave notifications (commencement, resumption, approval reminders): every hour.
 * - HRMS scheduled exits whose last day of work has passed: daily 00:30.
 */
export class CronJobScheduler {
  private static instance: CronJobScheduler
  private scheduledJobs: Map<string, cron.ScheduledTask> = new Map()

  private constructor() { }

  public static getInstance(): CronJobScheduler {
    if (!CronJobScheduler.instance) {
      CronJobScheduler.instance = new CronJobScheduler()
    }
    return CronJobScheduler.instance
  }

  /**
   * Start all cron jobs
   */
  public startAllJobs(): void {
    logger.info('Starting HRMS cron job scheduler...')
    this.scheduleLeaveNotifications()
    this.scheduleDueExits()
    logger.info('All HRMS cron jobs scheduled successfully')
  }

  /**
   * Stop all cron jobs
   */
  public stopAllJobs(): void {
    logger.info('Stopping all cron jobs...')
    this.scheduledJobs.forEach((job, name) => {
      job.stop()
      logger.info(`Stopped cron job: ${name}`)
    })
    this.scheduledJobs.clear()
    logger.info('All cron jobs stopped')
  }

  /**
   * B107 leave notifications: commencement / resumption notifications of the leave policies (sent in the hour of
   * their send time) and reminders of pending leave approvals. Runs at minute 0 of every hour, Kenya time.
   */
  private scheduleLeaveNotifications(): void {
    const jobName = 'hrms-leave-notifications'

    if (this.scheduledJobs.has(jobName)) {
      this.scheduledJobs.get(jobName)?.stop()
      this.scheduledJobs.delete(jobName)
    }

    const job = cron.schedule(
      '0 * * * *',
      async () => {
        try {
          const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
            return await leaveScheduledNotificationsUseCase(leaveDeps, transaction, new Date(getKenyaTime()))
          })
          logger.info(`HRMS leave notifications job: ${result.notifications} notification(s), ${result.reminders} reminder(s)`)
        } catch (error) {
          logger.error('Error in HRMS leave notifications cron job:', error)
        }
      },
      {
        timezone: 'Africa/Nairobi',
      },
    )

    this.scheduledJobs.set(jobName, job)
    logger.info('Scheduled HRMS leave notifications: every hour (Africa/Nairobi)')
  }

  /**
   * HRMS scheduled exits: employees whose last day of work has passed are exited (made inactive) — daily 00:30.
   */
  private scheduleDueExits(): void {
    const jobName = 'hrms-due-exits'

    if (this.scheduledJobs.has(jobName)) {
      this.scheduledJobs.get(jobName)?.stop()
      this.scheduledJobs.delete(jobName)
    }

    const job = cron.schedule(
      '30 0 * * *',
      async () => {
        try {
          const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
            return await processDueExitsUseCase(exitDeps, transaction)
          })
          logger.info(`HRMS due exits job: ${result.exited} employee(s) exited`)
        } catch (error) {
          logger.error('Error in HRMS due exits cron job:', error)
        }
      },
      {
        timezone: 'Africa/Nairobi',
      },
    )

    this.scheduledJobs.set(jobName, job)
    logger.info('Scheduled HRMS due exits: daily 00:30 (Africa/Nairobi)')
  }
}

// Export singleton instance
export const cronJobScheduler = CronJobScheduler.getInstance()

