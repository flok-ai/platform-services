import { readFile } from 'node:fs/promises'
import { assert, expect, test } from 'vitest'
import SwaggerParser from '@apidevtools/swagger-parser'
import { stringify } from 'yaml'
import { artifactSchemas } from '../../shared/utils/zod-schemas/index.ts'
import type { ArtifactSchemaName } from '../../shared/utils/zod-schemas/index.ts'
import { buildArtifactOpenApi } from '../../scripts/openapi/artifact-openapi.utils.ts'

// Compare serialized bytes so a hand edit cannot bypass regeneration.
test('committed OpenAPI matches freshly generated output', async () => {
  const committed = await readFile(new URL('../../docs/api/artifact.openapi.yaml', import.meta.url), 'utf8')
  expect(committed, 'Run npm run generate:artifact-openapi').toBe(stringify(buildArtifactOpenApi(), { lineWidth: 0 }))
})

test('OpenAPI generation is deterministic and does not retain caller mutations', async () => {
  const expected = buildArtifactOpenApi()
  const mutable = buildArtifactOpenApi()
  Object.assign(mutable.info, { title: 'Changed by a consumer' })
  delete mutable.components.schemas.Uuid
  expect(buildArtifactOpenApi()).toStrictEqual(expected)
  // Swagger Parser dereferences in place; it must not affect later builds.
  await SwaggerParser.validate(JSON.parse(JSON.stringify(buildArtifactOpenApi())), { resolve: { external: false } })
  expect(buildArtifactOpenApi()).toStrictEqual(expected)
})

test('generated OpenAPI structure and internal references validate without network access', async () => {
  const path = new URL('../../docs/api/artifact.openapi.yaml', import.meta.url)
  const document = await SwaggerParser.validate(path.pathname, { resolve: { external: false } })
  assert('openapi' in document)
  expect(document.openapi).toBe('3.0.3')
})

test('schema registry and exported component names agree', () => {
  expect(Object.keys(buildArtifactOpenApi().components.schemas).sort()).toStrictEqual(Object.keys(artifactSchemas).sort())
})

test('every documentation example satisfies its Zod schema', () => {
  interface Media {
    schema: { $ref: string }
    example?: unknown
  }
  interface Operation {
    requestBody?: { content: Record<string, Media> }
    responses: Record<string, { content: Record<string, Media> }>
  }
  const paths = buildArtifactOpenApi().paths as unknown as Record<string, Record<string, Operation>>
  const operations = Object.values(paths).flatMap(methods => Object.values(methods))
  const media = operations.flatMap(({ requestBody, responses }) => {
    const requestMedia = Object.values(requestBody?.content ?? {})
    const responseMedia = Object.values(responses).flatMap(response => Object.values(response.content))
    return requestMedia.concat(responseMedia)
  })
  const examples = media.filter(entry => 'example' in entry)
  expect(examples.length).toBe(20)
  for (const entry of examples) {
    const name = entry.schema.$ref.split('/').at(-1) as ArtifactSchemaName
    expect(artifactSchemas[name].safeParse(entry.example).success, name).toBe(true)
  }
})

test('public readiness operation documents the health media type for both outcomes', () => {
  const { get: readiness } = buildArtifactOpenApi().paths['/readyz']
  expect(readiness.tags).toEqual(['Health'])
  expect(readiness.security).toEqual([])
  expect(Object.keys(readiness.responses)).toEqual(['200', '503'])
  expect(readiness.responses[200].content['application/health+json'].example.status).toBe('pass')
  expect(readiness.responses[503].content['application/health+json'].example.status).toBe('fail')
})
