import { Transaction } from 'sequelize'
import type { TrainingMaterial, TMaterialType } from '@/infrastructure/orm/sqlize/models/TrainingMaterial'
import { deleteFileFromS3 } from '@/application/utils/common/uploadsFiles'
import { logger } from '@/infrastructure/helpers/logger'
import { badRequestError, notFoundError } from './employeeCommon'
import { fileUrl } from './onboarding/onboardingCommon'
import { TTrainingDeps } from './trainingUseCase'

export const TRAINING_MATERIAL_FOLDER = 'training-materials'
export const MATERIAL_TYPES: TMaterialType[] = ['presentation', 'document', 'recording', 'other']

const materialOut = (row: TrainingMaterial) => ({
  id: row.id,
  training_program_id: row.training_program_id,
  title: row.title,
  material_type: row.material_type,
  file_name: row.file_name,
  file_size: row.file_size,
  url: row.link_url ?? fileUrl(row.file_path),
  is_link: Boolean(row.link_url),
  created_at: row.get('created_at'),
})

export const trainingMaterialListUseCase = async ({ trainingRepo }: TTrainingDeps, programId: number, transaction: Transaction) => {
  if (!(await trainingRepo.findProgram(programId, transaction))) throw notFoundError('Training programme', programId)
  return (await trainingRepo.materialsOf(programId, transaction)).map(materialOut)
}

/** Records a material of a programme: a file already stored in S3 (path) or a link */
export const trainingMaterialCreateUseCase = async (
  { trainingRepo }: TTrainingDeps,
  programId: number,
  input: { title: string; material_type?: string; link_url?: string | null; path?: string | null; file_name?: string | null; file_size?: number | null },
  actorId: number,
  transaction: Transaction,
) => {
  const program = await trainingRepo.findProgram(programId, transaction)
  if (!program) throw notFoundError('Training programme', programId)
  if (program.status === 'cancelled') throw badRequestError('A cancelled programme takes no materials')
  const title = input.title?.trim()
  if (!title) throw badRequestError('Enter the title of the material')
  const type = (input.material_type ?? 'document') as TMaterialType
  if (!MATERIAL_TYPES.includes(type)) throw badRequestError('Choose the type of the material')
  const link = input.link_url?.trim() || null
  if (link && !/^https?:\/\/\S+$/i.test(link)) throw badRequestError('The link must start with http:// or https://')
  if (!link && !input.path) throw badRequestError('Upload a file or give a link')
  if (link && input.path) throw badRequestError('Give either a file or a link, not both')
  const row = await trainingRepo.createMaterial(
    { training_program_id: programId, title, material_type: type, link_url: link, file_path: input.path ?? null, file_name: input.file_name ?? null, file_size: input.file_size ?? null, is_active: 1, created_by: actorId },
    transaction,
  )
  return materialOut(row)
}

export const trainingMaterialDeleteUseCase = async ({ trainingRepo }: TTrainingDeps, id: number, actorId: number, transaction: Transaction) => {
  const row = await trainingRepo.findMaterial(id, transaction)
  if (!row) throw notFoundError('Training material', id)
  await row.update({ is_active: 0, updated_by: actorId }, { transaction })
  if (row.file_path) {
    try {
      await deleteFileFromS3(row.file_path)
    } catch (error) {
      logger.warn(`Training material ${id}: the file ${row.file_path} was not removed from S3: ${error instanceof Error ? error.message : String(error)}`)
    }
  }
  return { id }
}

/** The materials of the trainings the signed-in employee takes part in, newest first (view only) */
export const myMaterialsUseCase = async ({ trainingRepo }: TTrainingDeps, employeeId: number, transaction: Transaction) =>
  (await trainingRepo.materialsForEmployee(employeeId, transaction)).map((m) => ({
    ...materialOut(m),
    programme: { id: m.program.id, title: m.program.title, code: m.program.code, start_date: m.program.start_date, end_date: m.program.end_date },
  }))
