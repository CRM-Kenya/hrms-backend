import { joi } from '@/infrastructure/helpers/validator'
import * as process from 'process'

/**
 * 環境変数のバリデーション
 * Validation of environment variables
 */
const validNodeEnvValues = ['dev', 'prod']

const envSchema = joi
  .object({
    PORT: joi.number().required(),
    DB_NAME: joi.string().required(),
    // CRM database: owner of the employee / customer / contact and shared master tables (reference models)
    CRM_DB_NAME: joi.string().required(),
    DB_HOST: joi.string().hostname().required(),
    DB_PWD: joi.string().required(),
    DB_PORT: joi.number(),
    DB_USER: joi.string().required(),
    NODE_ENV: joi
      .string()
      .valid(...validNodeEnvValues)
      .required(),
    TMP_DIR: joi.string().required(),
    DIR: joi.string().required(),
    EMP_PASS: joi.string().required(),
    // Email service configuration
    EMAIL_SERVICE: joi
      .string()
      .valid('mailtrap', 'microsoft-graph')
      .default('mailtrap'),
    // Mailtrap configuration
    MAILTRAP_USER: joi.string().when('EMAIL_SERVICE', {
      is: 'mailtrap',
      then: joi.required(),
      otherwise: joi.optional(),
    }),
    MAILTRAP_PASS: joi.string().when('EMAIL_SERVICE', {
      is: 'mailtrap',
      then: joi.required(),
      otherwise: joi.optional(),
    }),
    // Microsoft Graph configuration
    MSAL_CLIENT_ID: joi.string().when('EMAIL_SERVICE', {
      is: 'microsoft-graph',
      then: joi.required(),
      otherwise: joi.optional(),
    }),
    MSAL_CLIENT_SECRET: joi.string().when('EMAIL_SERVICE', {
      is: 'microsoft-graph',
      then: joi.required(),
      otherwise: joi.optional(),
    }),
    MSAL_TENANT_ID: joi.string().when('EMAIL_SERVICE', {
      is: 'microsoft-graph',
      then: joi.required(),
      otherwise: joi.optional(),
    }),
    // SharePoint configuration
    SHAREPOINT_CRM_SITE_ID: joi.string().optional(),
    SHAREPOINT_DRAFT_LIBRARY_ID: joi.string().optional(),
    SHAREPOINT_TEMPLATES_LIBRARY_ID: joi.string().optional(),
    SHAREPOINT_FINAL_LIBRARY_ID: joi.string().optional(),
    SHAREPOINT_MAIN_LIBRARY_ID: joi.string().optional(),
    // Twilio configuration
    TWILIO_ACCOUNT_SID: joi.string(),
    TWILIO_AUTH_TOKEN: joi.string(),
    TWILIO_PHONE_NUMBER: joi.string(),
    TWILIO_WA_NUMBER: joi.string(),
    // AWS S3 configuration
    S3_KEY: joi.string(),
    S3_SECRET: joi.string(),
    S3_BUCKET: joi.string(),
    S3_REGION: joi.string(),
    S3_ENDPOINT: joi.string(),

    // EMAIL CONFIGURATION
    DEFAULT_SENDER_EMAIL_PROJECT: joi.string(),
    DEFAULT_SENDER_EMAIL_SALESLEAD: joi.string()
  })
  .required()

/**
 * The env used in the application
 */
export let env = {
  PORT: process.env['PORT'] || 3000,
  DB_NAME: process.env['DB_NAME'] || 'localhost',
  CRM_DB_NAME: process.env['CRM_DB_NAME'],
  DB_HOST: process.env['DB_HOST'],
  DB_PWD: process.env['DB_PWD'],
  DB_PORT: process.env['DB_PORT'] || 3306,
  DB_USER: process.env['DB_USER'] || 'root',
  NODE_ENV: process.env['NODE_ENV'] || 'dev',
  TMP_DIR: process.env['TMP_DIR'],
  DIR: process.env['DIR'],
  EMP_PASS: process.env['EMP_PASS'],
  // Email service configuration
  EMAIL_SERVICE: process.env['EMAIL_SERVICE'] || 'mailtrap',
  // Mailtrap configuration
  MAILTRAP_USER: process.env['MAILTRAP_USER'],
  MAILTRAP_PASS: process.env['MAILTRAP_PASS'],
  // Microsoft Graph configuration
  MSAL_CLIENT_ID: process.env['MSAL_CLIENT_ID'],
  MSAL_CLIENT_SECRET: process.env['MSAL_CLIENT_SECRET'],
  MSAL_TENANT_ID: process.env['MSAL_TENANT_ID'],
  // SharePoint configuration
  SHAREPOINT_CRM_SITE_ID: process.env['SHAREPOINT_CRM_SITE_ID'],
  SHAREPOINT_DRAFT_LIBRARY_ID: process.env['SHAREPOINT_DRAFT_LIBRARY_ID'],
  SHAREPOINT_TEMPLATES_LIBRARY_ID: process.env['SHAREPOINT_TEMPLATES_LIBRARY_ID'],
  SHAREPOINT_FINAL_LIBRARY_ID: process.env['SHAREPOINT_FINAL_LIBRARY_ID'],
  SHAREPOINT_MAIN_LIBRARY_ID: process.env['SHAREPOINT_MAIN_LIBRARY_ID'],
  // Twilio configuration
  TWILIO_ACCOUNT_SID: process.env['TWILIO_ACCOUNT_SID'],
  TWILIO_AUTH_TOKEN: process.env['TWILIO_AUTH_TOKEN'],
  TWILIO_PHONE_NUMBER: process.env['TWILIO_PHONE_NUMBER'],
  TWILIO_WA_NUMBER: process.env['TWILIO_WA_NUMBER'],
  // AWS S3 configuration
  S3_KEY: process.env['S3_KEY'],
  S3_SECRET: process.env['S3_SECRET'],
  S3_BUCKET: process.env['S3_BUCKET'],
  S3_REGION: process.env['S3_REGION'],
  S3_ENDPOINT: process.env['S3_ENDPOINT'],

  // EMAIL CONFIGURATION
    DEFAULT_SENDER_EMAIL_PROJECT: process.env['DEFAULT_SENDER_EMAIL_PROJECT'],
    DEFAULT_SENDER_EMAIL_SALESLEAD: process.env['DEFAULT_SENDER_EMAIL_SALESLEAD']
}

const selectEnvStore = async () => {
  return {
    PORT: process.env['PORT'],
    DB_NAME: process.env['DB_NAME'],
    CRM_DB_NAME: process.env['CRM_DB_NAME'],
    DB_HOST: process.env['DB_HOST'],
    DB_PWD: process.env['DB_PWD'],
    DB_PORT: process.env['DB_PORT'] || 3306,
    DB_USER: process.env['DB_USER'],
    NODE_ENV: process.env['NODE_ENV'] || 'dev',
    TMP_DIR: process.env['TMP_DIR'],
    DIR: process.env['DIR'],
    EMP_PASS: process.env['EMP_PASS'],
    // Email service configuration
    EMAIL_SERVICE: process.env['EMAIL_SERVICE'] || 'mailtrap',
    // Mailtrap configuration
    MAILTRAP_USER: process.env['MAILTRAP_USER'],
    MAILTRAP_PASS: process.env['MAILTRAP_PASS'],
    // Microsoft Graph configuration
    MSAL_CLIENT_ID: process.env['MSAL_CLIENT_ID'],
    MSAL_CLIENT_SECRET: process.env['MSAL_CLIENT_SECRET'],
    MSAL_TENANT_ID: process.env['MSAL_TENANT_ID'],
    // Twilio configuration
    TWILIO_ACCOUNT_SID: process.env['TWILIO_ACCOUNT_SID'],
    TWILIO_AUTH_TOKEN: process.env['TWILIO_AUTH_TOKEN'],
    TWILIO_PHONE_NUMBER: process.env['TWILIO_PHONE_NUMBER'],
    TWILIO_WA_NUMBER: process.env['TWILIO_WA_NUMBER'],
    // AWS S3 configuration
    S3_KEY: process.env['S3_KEY'],
    S3_SECRET: process.env['S3_SECRET'],
    S3_BUCKET: process.env['S3_BUCKET'],
    S3_REGION: process.env['S3_REGION'],
    S3_ENDPOINT: process.env['S3_ENDPOINT'],

   // EMAIL CONFIGURATION
    DEFAULT_SENDER_EMAIL_PROJECT: process.env['DEFAULT_SENDER_EMAIL_PROJECT'],
    DEFAULT_SENDER_EMAIL_SALESLEAD: process.env['DEFAULT_SENDER_EMAIL_SALESLEAD']
  }
}
export const loadEnv = async () => {
  const rawEnv = await selectEnvStore()
  const { error, value: validatedEnv } = envSchema.validate(rawEnv)
  if (error) {
    throw new Error(error.message)
  }

  env = { ...process.env, ...validatedEnv }
}
