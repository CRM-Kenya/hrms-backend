import * as cron from 'node-cron'
import { logger } from '@/infrastructure/helpers/logger'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import { leaveScheduledNotificationsUseCase } from '@/application/useCase/leaveRequestUseCase'
import { leaveDeps } from '@/interface/controller/hrms/leaveDeps'
import { processDueExitsUseCase } from '@/application/useCase/hrms/exitRequestUseCase'
import { exitDeps } from '@/interface/controller/hrms/exitRequestController'
import dayjs from 'dayjs'
import { runExpiryRemindersUseCase } from '@/application/useCase/hrms/expiryReminderMailUseCase'
import { MySqlExpiryReminderMailRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlExpiryReminderMailRepository'
import { sendReminderMail } from '@/application/utils/common/expiryReminderMailer'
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
    // TEMPORARILY DISABLED: all HRMS cron jobs are switched off for now. Uncomment to enable them again.
    // this.scheduleLeaveNotifications()
    // this.scheduleDueExits()
    // this.scheduleExpiryReminders()
    logger.info('HRMS cron jobs are disabled (commented out in startAllJobs)')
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
   * Contract expiry reminders (HRIS > Employee Settings > Expiry Reminders): every 15 minutes. A notification block is
   * sent once its time of day has passed, and each mail goes out once.
   */
  private scheduleExpiryReminders(): void {
    const jobName = 'hrms-expiry-reminders'
    this.scheduledJobs.get(jobName)?.stop()
    this.scheduledJobs.delete(jobName)

    const job = cron.schedule(
      '*/15 * * * *',
      async () => {
        try {
          const result = await MySQLCommonRepository.wrapInWorkUnitCtx(async (transaction) => {
            return await runExpiryRemindersUseCase(
              { now: dayjs(getKenyaTime()), dryRun: false },
              MySqlExpiryReminderMailRepository,
              sendReminderMail,
              transaction,
            )
          })
          if (result.sent || result.failed) logger.info(`HRMS expiry reminders job: ${result.sent} sent, ${result.failed} failed`)
        } catch (error) {
          logger.error('Error in HRMS expiry reminders cron job:', error)
        }
      },
      { timezone: 'Africa/Nairobi' },
    )

    this.scheduledJobs.set(jobName, job)
    logger.info('Scheduled HRMS expiry reminders: every 15 minutes (Africa/Nairobi)')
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

