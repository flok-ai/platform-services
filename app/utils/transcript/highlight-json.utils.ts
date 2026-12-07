/**
 * Highlight the Raw JSON sheet with Shiki’s JSON grammar and light and dark themes.
 * @module
 */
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

/**
 * Highlight the already formatted transcript with a shared Shiki instance.
 * The viewer renders token text through Vue interpolation, which escapes markup in tool output.
 * @param source - The complete, pretty-printed JSON shown in the Raw JSON sheet.
 * @returns Lines of tokens with their original text and light and dark foreground colors.
 * @throws If Shiki cannot initialize or highlight the input. The viewer can display the formatted source.
 */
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
