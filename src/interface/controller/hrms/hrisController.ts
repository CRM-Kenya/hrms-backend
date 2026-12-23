import { ParamsDictionary } from 'express-serve-static-core'
import { ParsedQs } from 'qs'
import {
  GetApiV1HrmsEmployeeContractsParams,
  GetApiV1HrmsEmployeeGroupsParams,
  GetApiV1HrmsHrisDashboardParams,
  PostApiV1HrmsEmployeeContractsBody,
  PostApiV1HrmsEmployeeGroupsBody,
  PutApiV1HrmsEmployeeContractsEmployeeEmployeeIdEmploymentStartBody,
  PutApiV1HrmsEmployeeContractsEmployeeEmployeeIdSupervisorsBody,
  PutApiV1HrmsEmployeeContractsIdBody,
  PutApiV1HrmsEmployeeGroupsIdBody,
} from '@/domain/types/models/api.schemas'
import { NextFunction, Request, Response } from 'express'
import { Transaction } from 'sequelize'
import { MySQLCommonRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository'
import { successResponse } from '@/infrastructure/helpers/response'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import {
  employeeGroupCreateUseCase,
  employeeGroupDeleteUseCase,
  employeeGroupEditUseCase,
  employeeGroupGetUseCase,
  employeeGroupListUseCase,
} from '@/application/useCase/hrms/employeeGroupUseCase'
import {
  hrisContractCreateUseCase,
  hrisContractDeleteUseCase,
  hrisContractEditUseCase,
  hrisContractGetUseCase,
  hrisContractListUseCase,
  hrisEmploymentStartUseCase,
  hrisSupervisorsSaveUseCase,
} from '@/application/useCase/hrms/hrisContractUseCase'
import { hrisDashboardUseCase } from '@/application/useCase/hrms/hrisDashboardUseCase'
import { MySqlHrisDashboardRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlHrisDashboardRepository'
import { MySqlEmployeeGroupRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlEmployeeGroupRepository'
import { MySqlHrisContractRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlHrisContractRepository'

// a request whose body and query are typed by the handler (helpers read any of them)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type TAnyReq = Request<ParamsDictionary, any, any, any>

const run = async (res: Response, next: NextFunction, work: (transaction: Transaction) => Promise<unknown>) => {
  try {
    successResponse(res, StatusCodes.OK, await MySQLCommonRepository.wrapInWorkUnitCtx(work))
  } catch (error) {
    next(error)
  }
}
const userOf = (req: TAnyReq) => req?.user?.employee_id
const idOf = (req: TAnyReq) => Number(req.params.id)
const employeeOf = (req: TAnyReq) => Number(req.params.employee_id)

/* ------------------------------ EMPLOYEE GROUPS ----------------------------- */

export const employeeGroupListController = (req: Request<ParamsDictionary, unknown, unknown, GetApiV1HrmsEmployeeGroupsParams>, res: Response, next: NextFunction) =>
  run(res, next, (t) => employeeGroupListUseCase(req.query as never, MySqlEmployeeGroupRepository, t))
export const employeeGroupGetController = (req: Request, res: Response, next: NextFunction) =>
  run(res, next, (t) => employeeGroupGetUseCase(idOf(req), MySqlEmployeeGroupRepository, t))
export const employeeGroupCreateController = (req: Request<ParamsDictionary, unknown, PostApiV1HrmsEmployeeGroupsBody, ParsedQs>, res: Response, next: NextFunction) =>
  run(res, next, (t) => employeeGroupCreateUseCase(req.body, userOf(req), MySqlEmployeeGroupRepository, t))
export const employeeGroupEditController = (req: Request<ParamsDictionary, unknown, PutApiV1HrmsEmployeeGroupsIdBody, ParsedQs>, res: Response, next: NextFunction) =>
  run(res, next, (t) => employeeGroupEditUseCase(idOf(req), req.body, userOf(req), MySqlEmployeeGroupRepository, t))
export const employeeGroupDeleteController = (req: Request, res: Response, next: NextFunction) =>
  run(res, next, (t) => employeeGroupDeleteUseCase(idOf(req), MySqlEmployeeGroupRepository, t))

/* --------------------------------- CONTRACTS -------------------------------- */

export const hrisContractListController = (req: Request<ParamsDictionary, unknown, unknown, GetApiV1HrmsEmployeeContractsParams>, res: Response, next: NextFunction) =>
  run(res, next, (t) => hrisContractListUseCase(req.query as never, MySqlHrisContractRepository, t))
export const hrisContractGetController = (req: Request, res: Response, next: NextFunction) =>
  run(res, next, (t) => hrisContractGetUseCase(employeeOf(req), MySqlHrisContractRepository, t))
export const hrisContractCreateController = (req: Request<ParamsDictionary, unknown, PostApiV1HrmsEmployeeContractsBody, ParsedQs>, res: Response, next: NextFunction) =>
  run(res, next, (t) => hrisContractCreateUseCase(req.body, userOf(req), MySqlHrisContractRepository, t))
export const hrisContractEditController = (req: Request<ParamsDictionary, unknown, PutApiV1HrmsEmployeeContractsIdBody, ParsedQs>, res: Response, next: NextFunction) =>
  run(res, next, (t) => hrisContractEditUseCase(idOf(req), req.body, userOf(req), MySqlHrisContractRepository, t))
export const hrisContractDeleteController = (req: Request, res: Response, next: NextFunction) =>
  run(res, next, (t) => hrisContractDeleteUseCase(idOf(req), MySqlHrisContractRepository, t))
export const hrisSupervisorsSaveController = (req: Request<ParamsDictionary, unknown, PutApiV1HrmsEmployeeContractsEmployeeEmployeeIdSupervisorsBody, ParsedQs>, res: Response, next: NextFunction) =>
  run(res, next, (t) => hrisSupervisorsSaveUseCase(employeeOf(req), req.body, userOf(req), MySqlHrisContractRepository, t))
export const hrisEmploymentStartController = (req: Request<ParamsDictionary, unknown, PutApiV1HrmsEmployeeContractsEmployeeEmployeeIdEmploymentStartBody, ParsedQs>, res: Response, next: NextFunction) =>
  run(res, next, (t) => hrisEmploymentStartUseCase(employeeOf(req), req.body.employment_start_date, userOf(req), MySqlHrisContractRepository, t))

/* ---------------------------------- DASHBOARD ---------------------------------- */

export const hrisDashboardController = (req: Request<ParamsDictionary, unknown, unknown, GetApiV1HrmsHrisDashboardParams>, res: Response, next: NextFunction) =>
  run(res, next, (t) => hrisDashboardUseCase(req.query as never, MySqlHrisDashboardRepository, t))
