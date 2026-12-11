/**
 * Render the agent's markdown messages as safe HTML for the step viewer.
 * @module
 */
import MarkdownIt from 'markdown-it'

// Agent output is untrusted: raw HTML is escaped, not passed through, and markdown-it rejects
// script-like link targets such as `javascript:`. Single line breaks stay visible, as in chat.
const markdown = new MarkdownIt({
  html: false,
  linkify: true,
  breaks: true,
})

// Open links in a new tab without handing the new page a reference to this one.
const renderLinkOpen = markdown.renderer.rules.link_open
  ?? ((tokens, index, options, _env, self) => self.renderToken(tokens, index, options))
markdown.renderer.rules.link_open = (tokens, index, options, env, self) => {
  tokens[index]?.attrSet('target', '_blank')
  tokens[index]?.attrSet('rel', 'noopener noreferrer')
  return renderLinkOpen(tokens, index, options, env, self)
}

/**
 * Convert markdown text to HTML. Raw HTML in the input is escaped and unsafe link targets are dropped,
 * so the result is safe to insert as markup.
 * @param source - Markdown written by the agent, such as a message with backticks, lists or headings.
 * @returns HTML for the rendered markdown.
 */
export function renderMarkdown(source: string): string {
  return markdown.render(source)
}
