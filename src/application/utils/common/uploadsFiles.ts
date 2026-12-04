import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import path from 'path'
import fs from 'fs'
import { Transaction } from 'sequelize'
import { env } from '@/infrastructure/env/env'
import { formatDate } from '../common/date'

import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { Contact } from '@/infrastructure/orm/sqlize/models/Contact'
import { Organization } from '@/infrastructure/orm/sqlize/models/Organization'
import { MGeneralRequestType } from '@/infrastructure/orm/sqlize/models/MGeneralRequestType'
import { AssignProposalAttachment } from '@/infrastructure/orm/sqlize/models/AssignProposalAttachment'
import { AssignCustomerOnboardingAttachment } from '@/infrastructure/orm/sqlize/models/AssignCustomerOnboardingAttachment'
import { TSNonChargeableDisbursement } from '@/infrastructure/orm/sqlize/models/TSNonChargeableDisbursement'
import { TSOffDutyDisbursement } from '@/infrastructure/orm/sqlize/models/TSOffDutyDisbursement'
import { TSProjectDateDisbursement } from '@/infrastructure/orm/sqlize/models/TSProjectDateDisbursement'
import { AssignProposalOnboardingAttachment } from '@/infrastructure/orm/sqlize/models/AssignProposalOnboardingAttachment'
import { AssignProposalIrcAttachment } from '@/infrastructure/orm/sqlize/models/AssignProposalIrcAttachment'
import { AssignCustomerExitAttachment } from '@/infrastructure/orm/sqlize/models/AssignCustomerExitAttachment'

/* -------------------------------------------------------------------------- */
/*                               S3 CLIENT                                    */
/* -------------------------------------------------------------------------- */

const s3 = new S3Client({
  region: env.S3_REGION,
  credentials: {
    accessKeyId: env.S3_KEY || '',
    secretAccessKey: env.S3_SECRET || '',
  },
})

/** Deletes one object from the bucket. `path` may be the stored full URL or the bare key. */
export const deleteFileFromS3 = async (path?: string | null) => {
  if (!path) return
  const bucket = env.S3_BUCKET || 'crmke'
  const key = path.replace(/^https?:\/\/[^/]+\//, '')
  await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }))
}

/* -------------------------------------------------------------------------- */
/*                                   TYPES                                    */
/* -------------------------------------------------------------------------- */

type UploadOptions = {
  files: Express.Multer.File[]
  entityId: number
  entityCode: string
  entityType: string
  attach_for?: string
  proposal_id?: number,
  year?:string,
  model: any
  transaction?: Transaction
}

/**
 * Uploads files to S3 under uploads/{entityType}/{entityCode}/ and returns the S3 keys (same naming as uploadFiles).
 */
export const uploadFilesToS3 = async (
  files: Express.Multer.File[],
  entityType: string,
  entityCode: string,
): Promise<string[]> => {
  if (!files?.length) return []

  const s3Bucket = env.S3_BUCKET || 'crmke'

  /* ------------------------------------------------------------------------ */
  /*                         UPLOAD FILES TO S3 (PARALLEL)                    */
  /* ------------------------------------------------------------------------ */

  return Promise.all(
    files.map(async file => {
      const ext = path.extname(file.originalname)
      const base = path.basename(file.originalname, ext)
      const filename = `${base}-${formatDate()}${ext}`
      const s3Key = `uploads/${entityType}/${entityCode}/${filename}`

      const fileContent = await fs.promises.readFile(file.path)

      await s3.send(
        new PutObjectCommand({
          Bucket: s3Bucket,
          Key: s3Key,
          Body: fileContent,
          ContentType: file.mimetype || 'application/octet-stream',
          ContentDisposition: 'inline',
        }),
      )

      // Temp file may already be gone (multer cleanup, retry, manual delete)
      //await fs.promises.rm(file.path, { force: true })

      return s3Key
    }),
  )
}

/* -------------------------------------------------------------------------- */
/*                               MAIN FUNCTION                                 */
/* -------------------------------------------------------------------------- */

export const uploadFiles = async ({
  files,
  entityId,
  entityCode,
  entityType,
  attach_for,
  proposal_id,
  year,
  model,
  transaction,
}: UploadOptions): Promise<void> => {
  if (!files?.length) return

  const uploadedKeys = await uploadFilesToS3(files, entityType, entityCode)

  /* ------------------------------------------------------------------------ */
  /*                        SIMPLE ENTITY UPDATES                              */
  /* ------------------------------------------------------------------------ */

  if (model === Employee) {
    await Employee.update(
      { profile_image: uploadedKeys[0] },
      { where: { id: entityId }, transaction },
    )
    return
  }

  if (model === Contact) {
    await Contact.update(
      { image: uploadedKeys[0] },
      { where: { id: entityId }, transaction },
    )
    return
  }

  if (model === Organization) {
    await Organization.update(
      { org_logo: uploadedKeys[0] },
      { where: { id: entityId }, transaction },
    )
    return
  }

  if (model === MGeneralRequestType) {
    await MGeneralRequestType.update(
      { icon: uploadedKeys[0] },
      { where: { id: entityId }, transaction },
    )
    return
  }

  if (model === TSNonChargeableDisbursement) {
    await TSNonChargeableDisbursement.update(
      { path: uploadedKeys[0] },
      { where: { id: entityId }, transaction },
    )
    return
  }
  if (model === TSProjectDateDisbursement) {
    await TSProjectDateDisbursement.update(
      { path: uploadedKeys[0] },
      { where: { id: entityId }, transaction },
    )
    return
  }
  if (model === TSOffDutyDisbursement) {
    await TSOffDutyDisbursement.update(
      { path: uploadedKeys[0] },
      { where: { id: entityId }, transaction },
    )
    return
  }
  /* ------------------------------------------------------------------------ */
  /*                     CUSTOMER ONBOARDING ATTACHMENTS                       */
  /* ------------------------------------------------------------------------ */

  if (model === AssignCustomerOnboardingAttachment) {
    const validDocTypes = [
      'appointment_sign',
      'professional_clearance',
      'kyc',
      'background_check',
    ]

    if (!validDocTypes.includes(entityType)) {
      throw new Error(`Invalid onboarding document type: ${entityType}`)
    }

    await AssignCustomerOnboardingAttachment.bulkCreate(
      uploadedKeys.map(key => ({
        onboarding_id: entityId,
        path: key,
        doc_for: entityType,
        year:year
      })),
      transaction ? { transaction } : undefined,
    )

    return
  }
   /* ------------------------------------------------------------------------ */
  /*                     CUSTOMER EXIT PROCESS ATTACHMENTS                       */
  /* ------------------------------------------------------------------------ */

  if (model === AssignCustomerExitAttachment) {
    const validDocTypes = [
      'appointment_sign',
      'professional_clearance',
      'resignation_letter'
    ]

    if (!validDocTypes.includes(entityType)) {
      throw new Error(`Invalid Exit document type: ${entityType}`)
    }

    await AssignCustomerExitAttachment.bulkCreate(
      uploadedKeys.map(key => ({
        exit_process_id: entityId,
        path: key,
        doc_for: entityType,
        year:year
      })),
      transaction ? { transaction } : undefined,
    )

    return
  }
  /* ------------------------------------------------------------------------ */
  /*                          PROPOSAL OnBoarding ATTACHMENTS                             */
  /* ------------------------------------------------------------------------ */

  if (model === AssignProposalOnboardingAttachment) {
    await AssignProposalOnboardingAttachment.bulkCreate(
      uploadedKeys.map(key => ({
        onboarding_id: entityId,
        proposal_id: proposal_id,
        path: key,
      })),
      transaction ? { transaction } : undefined,
    )
    return
  }

  /* ------------------------------------------------------------------------ */
  /*                          PROPOSAL ATTACHMENTS                             */
  /* ------------------------------------------------------------------------ */

  if (model === AssignProposalAttachment) {
    await AssignProposalAttachment.bulkCreate(
      uploadedKeys.map(key => ({
        proposal_id: entityId,
        path: key,
        is_proposal: entityType,
      })),
      transaction ? { transaction } : undefined,
    )
    return
  }

   /* ------------------------------------------------------------------------ */
  /*                          PROPOSAL IRC ATTACHMENTS                             */
  /* ------------------------------------------------------------------------ */

  if (model === AssignProposalIrcAttachment) {    
    await AssignProposalIrcAttachment.bulkCreate(
      uploadedKeys.map(key => ({
        proposal_id: entityId,
        path: key,
        is_proposal: entityType,
      })),
      transaction ? { transaction } : undefined,
    )
    return
  }

  /* ------------------------------------------------------------------------ */
  /*                          GENERIC ATTACHMENTS                             */
  /* ------------------------------------------------------------------------ */

  const modelFieldMap: Record<string, string> = {
    AssignBalanceSheetAttachment: 'balance_sheet_id',
    AssignContactAttachment: 'contact_id',
    AssignCreditNoteAttachment: 'credit_note_id',
    AssignCustomerAttachment: 'customer_id',
    AssignCustomerExitAttachment: 'exit_process_id',
    AssignEmployeeAttachment: 'employee_id',
    AssignGeneralQueryAttachment: 'general_queries_id',
    AssignInvoiceAttachment: 'invoice_id',
    AssignJobEstimationAttachment: 'job_estimation_id',
    AssignLeavePlanAttachment: 'leave_plan_id',
    AssignLeaveRequestAttachment: 'leave_request_id',
    AssignProjectAttachment: 'project_id',
    AssignSalesLeadAttachment: 'saleslead_id',
    AssignTravelRequestAttachment: 'travel_request_id',
    AssignWardrobeLoanAttachment: 'wardrobe_loan_id',
  }

  const foreignKey = modelFieldMap[model.name]

  if (!foreignKey) {
    throw new Error(`Unsupported attachment model: ${model.name}`)
  }

  await model.bulkCreate(
    uploadedKeys.map(key => ({
      [foreignKey]: entityId,
      path: key,
      ...(model.name === 'AssignEmployeeAttachment' ? { attach_for: attach_for || entityType || 'documents' } : {}),
    })),
    transaction ? { transaction } : undefined,
  )
}
