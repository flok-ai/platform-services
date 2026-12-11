import { expect, test } from 'vitest'
import { fileLanguage } from './file-language.utils.ts'

test('uses the lowercase extension of the file name', () => {
  expect(fileLanguage('/workspace/repository/main.TF')).toBe('tf')
  expect(fileLanguage('app/components/Detail.vue')).toBe('vue')
  expect(fileLanguage('archive.tar.gz')).toBe('gz')
})

test('uses the whole name for files without an extension and dotfiles', () => {
  expect(fileLanguage('/app/Makefile')).toBe('makefile')
  expect(fileLanguage('/app/Dockerfile')).toBe('dockerfile')
  expect(fileLanguage('/app/.gitignore')).toBe('.gitignore')
})

test('returns undefined when there is no file name', () => {
  expect(fileLanguage('/workspace/')).toBeUndefined()
  expect(fileLanguage('')).toBeUndefined()
})
