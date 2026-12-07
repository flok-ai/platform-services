import { expect, test } from 'vitest'
import { formatTranscriptValue } from './format-transcript-value.utils.ts'

test('preserves line breaks and indentation in tool text', () => {
  expect(formatTranscriptValue('line 1\n  line 2')).toBe('line 1\n  line 2')
})

test('formats structured values and handles missing fields', () => {
  expect(formatTranscriptValue({ path: 'example.ts' })).toBe('{\n  "path": "example.ts"\n}')
  expect(formatTranscriptValue(null)).toBe('null')
  expect(formatTranscriptValue(undefined)).toBe('')
})
