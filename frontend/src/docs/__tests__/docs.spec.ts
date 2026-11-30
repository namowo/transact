import { describe, expect, it } from 'vitest'
import { apiBaseUrl, docPages, docRoute, findDocPage } from '@/docs'

describe('documentation pages', () => {
  it('loads every Markdown file but the README, in menu order', () => {
    const slugs = docPages.map((page) => page.slug)
    expect(slugs[0]).toBe('index')
    expect(slugs).not.toContain('README')
    expect(slugs).toEqual(
      expect.arrayContaining(['new-laboratory', 'users-and-permissions', 'faq', 'api']),
    )
    const orders = docPages.map((page) => page.order)
    expect(orders).toEqual([...orders].sort((a, b) => a - b))
  })

  it('every page has a title, and card pages a description', () => {
    for (const page of docPages) {
      expect(page.title).toBeTruthy()
      if (page.card) expect(page.description).toBeTruthy()
    }
  })

  it('gives headings anchors matching the search sections', () => {
    const faq = findDocPage('faq')!
    const section = faq.sections.find((s) => s.title === 'I forgot my password.')!
    expect(section.id).toBe('i-forgot-my-password')
    expect(faq.html).toContain('<h2 id="i-forgot-my-password">')
    expect(section.text).toContain('Forgot password?')
  })

  it('opens external links in a new tab, internal ones in place', () => {
    const faq = findDocPage('faq')!
    expect(faq.html).toMatch(/<a href="https:\/\/github\.com\/[^"]+" target="_blank"/)
    expect(faq.html).toContain('<a href="/profile/security">')
  })

  it('fills in placeholders', () => {
    const api = findDocPage('api')!
    expect(api.html).toContain(`${apiBaseUrl}users/me`)
    expect(api.html).not.toContain('{{')
  })

  it('internal doc links point at existing pages and anchors', () => {
    for (const page of docPages) {
      for (const [, slug, hash] of page.html.matchAll(/href="\/docs\/([\w-]+)(?:#([\w-]+))?"/g)) {
        const target = findDocPage(slug)
        expect(target, `${page.slug} links to /docs/${slug}`).toBeTruthy()
        if (hash) expect(target!.html).toContain(`id="${hash}"`)
      }
    }
  })

  it('routes to the overview and to pages', () => {
    expect(docRoute(findDocPage('index')!)).toEqual({ name: 'docs', hash: '' })
    expect(docRoute(findDocPage('faq')!, 'x')).toEqual({
      name: 'docs-page',
      params: { slug: 'faq' },
      hash: '#x',
    })
  })
})
