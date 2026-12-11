import { expect, test } from 'vitest'
import { renderMarkdown } from './render-markdown.utils.ts'

test('renders inline code, emphasis, headings and lists', () => {
  const html = renderMarkdown('## Summary\n\nRan `npm test` with **no** failures.\n\n- one\n- two\n\n1. first')
  expect(html).toContain('<h2>Summary</h2>')
  expect(html).toContain('<code>npm test</code>')
  expect(html).toContain('<strong>no</strong>')
  expect(html).toContain('<ul>')
  expect(html).toContain('<ol>')
})

test('keeps single line breaks', () => {
  expect(renderMarkdown('one\ntwo')).toContain('one<br>\ntwo')
})

test('escapes raw HTML instead of passing it through', () => {
  const html = renderMarkdown('<img src=x onerror=alert(1)> and <script>alert(1)</script>')
  expect(html).not.toContain('<img')
  expect(html).not.toContain('<script')
  expect(html).toContain('&lt;img')
})

test('opens links safely and refuses script links', () => {
  expect(renderMarkdown('[docs](https://example.com)')).toContain('target="_blank" rel="noopener noreferrer"')
  expect(renderMarkdown('[bad](javascript:alert(1))')).not.toContain('<a ')
})
