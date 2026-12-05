import { writeFile } from 'node:fs/promises'
import { stringify } from 'yaml'
import { buildArtifactOpenApi } from './openapi/artifact-openapi.utils.ts'

const output = new URL('../docs/api/artifact.openapi.yaml', import.meta.url)
await writeFile(output, stringify(buildArtifactOpenApi(), { lineWidth: 0 }))
console.log('Generated artifact OpenAPI from Zod schemas and TypeScript HTTP definitions.')
