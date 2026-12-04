import { NextFunction, Request, Response } from 'express'
import { Op } from 'sequelize'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import { successResponse } from '@/infrastructure/helpers/response'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import { removedColumnsFromList } from '@/infrastructure/configs/constants/commonConstant'
import { searchSortAndPaginate } from '@/application/utils/common/searchSortAndPaginate'
import { TWhereClause } from '@/domain/types/globalTypes'
import { MLeaveRequestType } from '@/infrastructure/orm/sqlize/models/MLeaveRequestType'
import { MLeaveStatus } from '@/infrastructure/orm/sqlize/models/MLeaveStatus'
import {
  deleteLeaveAttachment,
  mySqlLeaveAttachmentRepository,
  mySqlLeaveCountsRepository,
  mySqlLeaveRequestTypeRepository,
} from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlLeaveReferenceRepository'

const run = <T>(fn: Parameters<typeof MySQLCommonRepository.wrapInWorkUnitCtx<T>>[0]) =>
  MySQLCommonRepository.wrapInWorkUnitCtx(fn)

/* ------------------------- master/leave-request-type ------------------------ */

export const leaveRequestTypeCreateController = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await run((t) => mySqlLeaveRequestTypeRepository.create(req.body, t))
    successResponse(res, StatusCodes.OK, { success: true })
  } catch (error) {
    next(error)
  }
}

export const leaveRequestTypeEditController = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await run((t) => mySqlLeaveRequestTypeRepository.edit(Number(req.params['id']), req.body, t))
    successResponse(res, StatusCodes.OK, { success: true })
  } catch (error) {
    next(error)
  }
}

export const leaveRequestTypeListController = async (req: Request, res: Response, next: NextFunction) => {
  const { page = 1, pageSize = 10, searchQuery, sortDirection, is_active = '' } = req.query
  try {
    const result = await run(async (t) => {
      const whereClause: TWhereClause = { [Op.and]: [] }
      if (is_active !== '') whereClause[Op.and].push({ is_active: Number(is_active) })
      const parsedSearch = searchQuery ? JSON.parse(searchQuery as string) : {}
      const multipleSort = sortDirection ? JSON.parse(sortDirection as string) : []
      const columns = Object.keys(MLeaveRequestType.getAttributes()).filter(
        (column) => !removedColumnsFromList.includes(column),
      )
      return searchSortAndPaginate(
        parsedSearch,
        parseInt(page as string),
        parseInt(pageSize as string),
        multipleSort,
        columns,
        mySqlLeaveRequestTypeRepository,
        t,
        [],
        '',
        '',
        '',
        whereClause,
      )
    })
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const leaveRequestTypeGetController = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await run((t) => mySqlLeaveRequestTypeRepository.getSingle(Number(req.params['id']), [], t))
    successResponse(res, StatusCodes.OK, result || 'Not found with this id')
  } catch (error) {
    next(error)
  }
}

/* ------------------------------ leave attachments --------------------------- */

export const getLeavePlanFilesController = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await run((t) =>
      mySqlLeaveAttachmentRepository.getLeavePlanFiles(parseInt(req.params['leave_plan_id'] as string), t),
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const getLeaveReqFilesController = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await run((t) =>
      mySqlLeaveAttachmentRepository.getLeaveReqFiles(parseInt(req.params['leave_request_id'] as string), t),
    )
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

/* --------------------------- projects/total-leave-counts -------------------- */

export const getTotalLeaveController = async (req: Request, res: Response, next: NextFunction) => {
  const emp_id = req.query['emp_id'] ? parseInt(req.query['emp_id'] as string) : undefined
  try {
    const result = await run((t) => mySqlLeaveCountsRepository.leaveCounts(t, emp_id))
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}

export const deleteLeaveAttachmentController = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await run((t) =>
      deleteLeaveAttachment(parseInt(req.params['id'] as string), String(req.query['modelName'] ?? ''), t),
    )
    successResponse(res, StatusCodes.ACCEPTED, result)
  } catch (error) {
    next(error)
  }
}

/* ------------------------ master/drop (HRMS dropdowns) ----------------------- */

/** Dropdown masters owned by HRMS: leave-status, leave-request-type (was served by crm-api) */
export const hrmsMasterDropController = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await run(async (transaction) => {
      switch (req.params['master']) {
        case 'leave-status':
          return MLeaveStatus.findAll({
            attributes: ['id', 'name'],
            where: { is_active: true },
            order: [['name', 'asc']],
            transaction,
          })
        case 'leave-request-type':
          return MLeaveRequestType.findAll({
            attributes: ['id', 'name'],
            where: { is_active: true },
            order: [['name', 'asc']],
            transaction,
          })
        default:
          return null
      }
    })
    if (result === null) {
      next()
      return
    }
    successResponse(res, StatusCodes.OK, result)
  } catch (error) {
    next(error)
  }
}
