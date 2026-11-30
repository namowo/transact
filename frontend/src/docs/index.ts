// The in-app documentation: every Markdown file in this folder is a page
// (see README.md). Files are bundled at build time, so nothing is fetched.
import { Marked, type Tokens } from 'marked'

export interface DocSection {
  // Anchor of the section's heading; '' for the text before the first one.
  id: string
  title: string
  // Plain text, for search.
  text: string
}

export interface DocPage {
  // File name without ".md"; "index" is the overview.
  slug: string
  title: string
  label: string
  icon: string
  order: number
  description: string
  card: boolean
  html: string
  sections: DocSection[]
}

const files = import.meta.glob<string>(['./*.md', '!./README.md'], {
  query: '?raw',
  import: 'default',
  eager: true,
})

// The API base URL ends with "/api/v1/" (or is "/api/v1" in dev).
export const apiBaseUrl = new URL(
  import.meta.env.VITE_API_BASE_URL ?? '/api/v1',
  window.location.origin,
).href.replace(/\/?$/, '/')

const placeholders: Record<string, string> = { apiBaseUrl }

function parseFrontMatter(raw: string): { data: Record<string, string>; body: string } {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(raw)
  if (!match) return { data: {}, body: raw }
  const data: Record<string, string> = {}
  for (const line of match[1]!.split(/\r?\n/)) {
    const separator = line.indexOf(':')
    if (separator === -1) continue
    const key = line.slice(0, separator).trim()
    const value = line
      .slice(separator + 1)
      .trim()
      .replace(/^(['"])(.*)\1$/, '$2')
    if (key) data[key] = value
  }
  return { data, body: raw.slice(match[0].length) }
}

// Markdown to plain text, good enough for search and anchors.
function plainText(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_`~>#|]/g, ' ')
    .replace(/^\s*(?:[-+]|\d+\.)\s+/gm, '')
    .replace(/-{3,}/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function slugify(text: string): string {
  return plainText(text)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s+/g, '-')
}

// Unique anchors within one page, the way GitHub numbers repeated headings.
function anchorMaker() {
  const seen = new Map<string, number>()
  return (text: string) => {
    const base = slugify(text) || 'section'
    const count = seen.get(base) ?? 0
    seen.set(base, count + 1)
    return count ? `${base}-${count}` : base
  }
}

function isExternal(href: string): boolean {
  return /^[a-z][a-z\d+.-]*:/i.test(href) && !href.startsWith(window.location.origin)
}

function render(body: string): string {
  const anchor = anchorMaker()
  const marked = new Marked({
    gfm: true,
    renderer: {
      heading({ tokens, depth, text }: Tokens.Heading) {
        return `<h${depth} id="${anchor(text)}">${this.parser.parseInline(tokens)}</h${depth}>\n`
      },
      link({ href, title, tokens }: Tokens.Link) {
        const text = this.parser.parseInline(tokens)
        const titleAttr = title ? ` title="${title}"` : ''
        const external = isExternal(href) ? ' target="_blank" rel="noopener"' : ''
        return `<a href="${href}"${titleAttr}${external}>${text}</a>`
      },
    },
  })
  // Wide tables scroll on their own instead of widening the page.
  return marked
    .parse(body, { async: false })
    .replace(/<table>/g, '<div class="overflow-x-auto"><table>')
    .replace(/<\/table>/g, '</table></div>')
}

// The page itself (with its description and intro) and each "##" section.
function sectionsOf(body: string, pageTitle: string, description: string): DocSection[] {
  const anchor = anchorMaker()
  const sections: DocSection[] = [{ id: '', title: pageTitle, text: description }]
  for (const token of new Marked({ gfm: true }).lexer(body)) {
    if (token.type === 'heading') {
      const id = anchor(token.text)
      if (token.depth === 2) {
        sections.push({ id, title: plainText(token.text), text: '' })
        continue
      }
    }
    const current = sections[sections.length - 1]!
    current.text = `${current.text} ${plainText(token.raw)}`.trim()
  }
  return sections
}

function load(path: string, raw: string): DocPage {
  const slug = path.replace(/^\.\//, '').replace(/\.md$/, '')
  const { data, body: template } = parseFrontMatter(raw)
  const body = template.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, key: string) =>
    key in placeholders ? placeholders[key]! : match,
  )
  const title = data.title || slug
  return {
    slug,
    title,
    label: data.label || title,
    icon: data.icon || 'i-lucide-file-text',
    order: Number(data.order ?? 100),
    description: data.description ?? '',
    card: data.card === 'true',
    html: render(body),
    sections: sectionsOf(body, title, data.description ?? ''),
  }
}

export const docPages: DocPage[] = Object.entries(files)
  .map(([path, raw]) => load(path, raw))
  .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title))

export function findDocPage(slug: string | undefined): DocPage | undefined {
  return docPages.find((page) => page.slug === (slug || 'index'))
}

// Route to a page, or to one of its sections.
export function docRoute(page: DocPage, sectionId = '') {
  const hash = sectionId ? `#${sectionId}` : ''
  return page.slug === 'index'
    ? { name: 'docs', hash }
    : { name: 'docs-page', params: { slug: page.slug }, hash }
}
