import { NextFunction, Request, Response } from 'express'
import { ParamsDictionary } from 'express-serve-static-core'
import { ParsedQs } from 'qs'
import { GetApiV1HrmsMyWorkspaceTeamParams } from '@/domain/types/models/api.schemas'
import * as workspace from '@/application/useCase/hrms/workspaceUseCase'
import { MySqlApprovalRequestRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlApprovalRequestRepository'
import { MySqlWorkspaceRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlWorkspaceRepository'
import { queryNumber, runLeaveUseCase } from './leaveDeps'

const deps = { workspaceRepo: MySqlWorkspaceRepository, approvalRepo: MySqlApprovalRequestRepository }
const actorOf = (req: Pick<Request, 'user'>) => Number(req.user?.employee_id)

type TReq<Q = ParsedQs> = Request<ParamsDictionary, unknown, unknown, Q>
const run =
  <Q = ParsedQs>(work: (req: TReq<Q>, t: Parameters<Parameters<typeof runLeaveUseCase>[2]>[0]) => Promise<unknown>) =>
  (req: TReq<Q>, res: Response, next: NextFunction) =>
    runLeaveUseCase(res, next, (t) => work(req, t))

export const myWorkspaceRoles = run((req, t) => workspace.workspaceRolesUseCase(deps, actorOf(req), t))
export const myWorkspaceTeam = run<Partial<GetApiV1HrmsMyWorkspaceTeamParams>>((req, t) =>
  workspace.workspaceTeamUseCase(
    deps,
    actorOf(req),
    { scope: req.query.scope === 'hod' ? 'hod' : 'supervisor', department_id: queryNumber(req.query.department_id), days: queryNumber(req.query.days) },
    t,
  ),
)
