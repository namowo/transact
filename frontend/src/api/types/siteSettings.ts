export type LegalPageMode = 'text' | 'url'

export interface SiteSettings {
  id: number
  sitePrintMode: LegalPageMode
  sitePrintText?: string | null
  sitePrintUrl?: string | null
}

export interface SiteSettingsInput {
  sitePrintMode?: LegalPageMode
  sitePrintText?: string | null
  sitePrintUrl?: string | null
}
