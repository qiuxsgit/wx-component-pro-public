import { parseSiteURL } from '@/config/site-url'

declare const process: { env: Record<string, string | undefined> }

const env = process.env
const assets = new Set<string>(JSON.parse(env.SITE_AVAILABLE_ASSETS ?? '[]'))

export const SITE_ICON = '/favicon.svg'

function filingURL(value?: string) {
  const url = parseSiteURL(value)
  return url?.protocol === 'https:' ? url.href : undefined
}

export const SITE = {
  name: env.SITE_NAME?.trim() || '微信第三方平台',
  operator: env.SITE_OPERATOR?.trim(),
  description: '在微信工作台管理公众号和小程序，用 AI 辅助创作图文、安排群发，与团队协作完成小程序提审、发布和微信接口接入。',
  icp: env.SITE_ICP?.trim(),
  icpURL: filingURL(env.SITE_ICP_URL),
  police: env.SITE_POLICE?.trim(),
  policeURL: filingURL(env.SITE_POLICE_URL),
  email: env.SITE_EMAIL?.trim(),
  wechat: env.SITE_WECHAT?.trim(),
  qq: env.SITE_QQ?.trim(),
} as const

export function siteAsset(filename: string) {
  return assets.has(filename) ? `/site-assets/${filename}` : undefined
}
