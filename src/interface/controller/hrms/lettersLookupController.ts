import { NextFunction, Request, Response } from 'express'
import { ParamsDictionary } from 'express-serve-static-core'
import { ParsedQs } from 'qs'
import {
  GetApiV1HrmsLettersParams,
  GetApiV1HrmsLookupsTypeParams,
  PostApiV1HrmsLettersGenerateBody,
  PostApiV1HrmsLookupsBody,
  PutApiV1HrmsLookupsIdBody,
} from '@/domain/types/models/api.schemas'
import * as letters from '@/application/useCase/hrms/onboarding/letterUseCase'
import * as lookups from '@/application/useCase/hrms/lookupUseCase'
import { MySqlLookupRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlLookupRepository'
import { queryNumber, runLeaveUseCase } from './leaveDeps'

// a request whose body and query are typed by the handler (helpers read any of them)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type TAnyReq = Request<ParamsDictionary, any, any, any>

const lookupDeps = { lookupRepo: MySqlLookupRepository }

const actorOf = (req: TAnyReq) => Number(req.user?.employee_id)
const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : undefined)
type TReq<B = unknown, Q = ParsedQs> = Request<ParamsDictionary, unknown, B, Q>
const run = <B = unknown, Q = ParsedQs>(work: (req: TReq<B, Q>, t: Parameters<Parameters<typeof runLeaveUseCase>[2]>[0]) => Promise<unknown>) => (req: TReq<B, Q>, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => work(req, t))

// generated letters register and generation service
export const registerTypes = run(async () => letters.letterRegisterTypesUseCase())
export const registerList = run<unknown, GetApiV1HrmsLettersParams>((req, t) =>
  letters.letterRegisterListUseCase(
    {
      page: queryNumber(req.query.page) ?? 1,
      pageSize: queryNumber(req.query.pageSize) ?? 10,
      search: text(req.query.search),
      letter_type: text(req.query.letter_type),
      status: text(req.query.status),
      employee_id: queryNumber(req.query.employee_id),
      from: text(req.query.from),
      to: text(req.query.to),
    },
    t,
  ),
)
export const registerGenerate = run<PostApiV1HrmsLettersGenerateBody, ParsedQs>((req, t) => letters.letterGenerateUseCase(req.body, actorOf(req), t))
/** The page itself (HTML), like the onboarding letter preview */
export const registerPreview = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { MySQLCommonRepository } = await import('@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlCommonRepository')
    const html = await MySQLCommonRepository.wrapInWorkUnitCtx((t) => letters.letterRegisterPreviewUseCase(Number(req.params.id), t))
    res.type('html').send(html)
  } catch (error) {
    next(error)
  }
}

// lookup values and reference data
export const lookupTypes = run((_req, t) => lookups.lookupTypesUseCase(lookupDeps, t))
export const lookupList = run<unknown, GetApiV1HrmsLookupsTypeParams>((req, t) => lookups.lookupListUseCase(lookupDeps, String(req.params.type), Number(req.query.include_inactive) === 1, t))
export const lookupCreate = run<PostApiV1HrmsLookupsBody, ParsedQs>((req, t) => lookups.lookupCreateUseCase(lookupDeps, req.body, actorOf(req), t))
export const lookupUpdate = run<PutApiV1HrmsLookupsIdBody, ParsedQs>((req, t) => lookups.lookupUpdateUseCase(lookupDeps, Number(req.params.id), req.body, actorOf(req), t))
export const lookupDelete = run((req, t) => lookups.lookupDeleteUseCase(lookupDeps, Number(req.params.id), t))
