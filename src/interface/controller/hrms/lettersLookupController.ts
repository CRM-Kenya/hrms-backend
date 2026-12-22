import { NextFunction, Request, Response } from 'express'
import * as letters from '@/application/useCase/hrms/onboarding/letterUseCase'
import * as lookups from '@/application/useCase/hrms/lookupUseCase'
import { queryNumber, runLeaveUseCase } from './leaveDeps'

const actorOf = (req: Request) => Number(req.user?.employee_id)
const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : undefined)
const run = (work: (req: Request, t: Parameters<Parameters<typeof runLeaveUseCase>[2]>[0]) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) =>
  runLeaveUseCase(res, next, (t) => work(req, t))

// generated letters register and generation service
export const registerTypes = run(async () => letters.letterRegisterTypesUseCase())
export const registerList = run((req, t) =>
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
export const registerGenerate = run((req, t) => letters.letterGenerateUseCase(req.body, actorOf(req), t))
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
export const lookupTypes = run((_req, t) => lookups.lookupTypesUseCase(t))
export const lookupList = run((req, t) => lookups.lookupListUseCase(String(req.params.type), req.query.include_inactive === '1', t))
export const lookupCreate = run((req, t) => lookups.lookupCreateUseCase(req.body, actorOf(req), t))
export const lookupUpdate = run((req, t) => lookups.lookupUpdateUseCase(Number(req.params.id), req.body, actorOf(req), t))
export const lookupDelete = run((req, t) => lookups.lookupDeleteUseCase(Number(req.params.id), t))
