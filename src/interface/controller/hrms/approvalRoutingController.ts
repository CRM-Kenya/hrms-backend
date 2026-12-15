import { NextFunction, Request, RequestHandler, Response } from 'express'
import { Transaction } from 'sequelize'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import { successResponse } from '@/infrastructure/helpers/response'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import { approvalOverviewUseCase } from '@/application/useCase/hrms/approvalOverviewUseCase'
import {
  routingRuleCreateUseCase,
  routingRuleDeleteUseCase,
  routingRuleEditUseCase,
  routingRuleListUseCase,
  routingRuleTestUseCase,
} from '@/application/useCase/hrms/approvalRoutingUseCase'

const handle =
  (status: number, run: (req: Request, t: Transaction) => Promise<unknown>): RequestHandler =>
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      successResponse(res, status, await MySQLCommonRepository.wrapInWorkUnitCtx((t) => run(req, t)))
    } catch (error) {
      next(error)
    }
  }

const uid = (req: Request) => req.user?.employee_id as number | undefined

export const routingRuleListController = handle(StatusCodes.OK, (req, t) => routingRuleListUseCase(String(req.query.module_code || 'hrms.leave.request'), t))
export const routingRuleCreateController = handle(StatusCodes.CREATED, (req, t) => routingRuleCreateUseCase(req.body, uid(req), t))
export const routingRuleEditController = handle(StatusCodes.OK, (req, t) => routingRuleEditUseCase(Number(req.params.id), req.body, uid(req), t))
export const routingRuleDeleteController = handle(StatusCodes.OK, (req, t) => routingRuleDeleteUseCase(Number(req.params.id), t))
export const routingRuleTestController = handle(StatusCodes.OK, (req, t) => routingRuleTestUseCase(req.body, t))

export const approvalOverviewController = handle(StatusCodes.OK, (req, t) =>
  approvalOverviewUseCase(
    {
      status: req.query.status ? String(req.query.status) : undefined,
      module_id: req.query.module_id ? Number(req.query.module_id) : undefined,
      search: req.query.search ? String(req.query.search) : undefined,
      page: Math.max(1, Number(req.query.page) || 1),
      pageSize: Math.min(100, Math.max(1, Number(req.query.pageSize) || 20)),
    },
    t,
  ),
)
