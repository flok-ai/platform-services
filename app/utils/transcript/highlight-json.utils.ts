import { createHighlighterCore } from 'shiki/core'
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript'
import json from 'shiki/langs/json.mjs'
import dark from 'shiki/themes/github-dark.mjs'
import light from 'shiki/themes/github-light.mjs'

// The Raw JSON sheet imports this module on first open and reuses the highlighter.
const highlighter = createHighlighterCore({
  langs: [json],
  themes: [light, dark],
  engine: createJavaScriptRegexEngine(),
})

/** Highlight pretty-printed JSON as text tokens that Vue can render with escaping. */
export async function highlightJson(source: string) {
  const shiki = await highlighter
  return shiki.codeToTokens(source, {
    lang: 'json',
    themes: {
      light: 'github-light',
      dark: 'github-dark',
    },
    defaultColor: 'light-dark()',
  }).tokens
}
