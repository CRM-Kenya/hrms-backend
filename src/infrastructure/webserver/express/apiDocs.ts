import Express from 'express'
import fs from 'node:fs'
import type { JsonObject } from 'swagger-ui-express'
import swaggerUI from 'swagger-ui-express'


const HRMS_PATH_PREFIX = '/api/v1/hrms'

/**
 * Builds a module-level OpenAPI document that keeps only the paths starting with `pathPrefix`
 * and the tags those paths use (components are shared with the main document)
 */
const filterDocumentByPathPrefix = (document: JsonObject, pathPrefix: string, title: string): JsonObject => {
  const paths = Object.fromEntries(
    Object.entries(document.paths as Record<string, Record<string, { tags?: string[] }>>).filter(([path]) =>
      path.startsWith(pathPrefix),
    ),
  )
  const usedTags = new Set(
    Object.values(paths).flatMap((operations) => Object.values(operations).flatMap((operation) => operation?.tags ?? [])),
  )
  const tags = ((document.tags ?? []) as { name: string }[]).filter((t) => usedTags.has(t.name))
  return { ...document, info: { ...document.info, title }, tags, paths }
}

/**
 *  Swagger UI router
 */
export const apiDocs = (router: Express.Router) => {
  const openAPIJsonFile = 'api-docs/_openapi.json'
  const openAPIExternalJsonFile = 'api-docs/_openapi_external.json'

  // Serves static swagger.json
  const swaggerDocument = JSON.parse(
    fs.readFileSync(openAPIJsonFile, 'utf8'),
  ) as JsonObject

  let swaggerExternalDocument: JsonObject = swaggerDocument
  if (fs.existsSync(openAPIExternalJsonFile)) {
    swaggerExternalDocument = JSON.parse(
      fs.readFileSync(openAPIExternalJsonFile, 'utf8'),
    ) as JsonObject
  }

  const hrmsSwaggerDocument = filterDocumentByPathPrefix(swaggerDocument, HRMS_PATH_PREFIX, 'GT-Kenya-HRMS-API')

  router.use('/api-docs/openapi.json', Express.static(openAPIJsonFile))
  router.get('/api-docs/hrms/openapi.json', (_req, res) => res.json(hrmsSwaggerDocument))
  router.use('/api-docs/special/openapi.json', Express.static(openAPIExternalJsonFile))

  // Serves Special Swagger UI for External Partner at /api-docs/special
  router.use(
    '/api-docs/special',
    swaggerUI.serveFiles(swaggerExternalDocument),
    swaggerUI.setup(swaggerExternalDocument),
  )

  // Serves HRMS module Swagger UI at /api-docs/hrms
  router.use(
    '/api-docs/hrms',
    swaggerUI.serveFiles(hrmsSwaggerDocument),
    swaggerUI.setup(hrmsSwaggerDocument),
  )

  // Serves Main Swagger UI at /api-docs
  router.use(
    '/api-docs',
    swaggerUI.serveFiles(swaggerDocument),
    swaggerUI.setup(swaggerDocument),
  )

  return router
}
