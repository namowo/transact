# Documentation pages

Every `.md` file in this folder (except this README) is one page of the
in-app documentation at `/docs`. The file name is the page's address:
`adding-a-study.md` is `/docs/adding-a-study`, and `index.md` is `/docs`.

## Front matter

Each file starts with a block like this:

```md
---
title: Adding a study          # page heading and browser title
label: Adding a study          # menu entry (defaults to the title)
icon: i-lucide-book-plus       # menu icon, any Lucide icon: https://lucide.dev/icons
order: 4                       # position in the menu, lowest first
description: From study details through planning and data entry to publication.
card: true                     # also show the page as a card on the overview
---
```

`description` is shown under the heading, on the overview card and in search.

## Writing

- Plain Markdown (GitHub style): `##` headings, lists, **bold**, tables, code.
- Use `##` for sections. Each one is a search result and gets an anchor, so
  `/docs/faq#i-forgot-my-password` links straight to it.
- Link to other pages and app screens with a path: `[Users & permissions](/docs/users-and-permissions)`,
  `[Profile → API keys](/profile/api-keys)`. Links to other sites open in a new tab.
- `{{apiBaseUrl}}` is replaced with this instance's API address, e.g. `https://example.org/api/v1/`.

New files show up in the menu and in search automatically; there is nothing
to register.
