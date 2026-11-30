import { ref } from 'vue'

// Label of the documentation page on screen, for the breadcrumb. Kept apart
// from ./index.ts so the app layout doesn't load every page and the
// Markdown renderer.
export const currentDocLabel = ref<string | null>(null)
