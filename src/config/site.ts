declare const process: { env: Record<string, string | undefined> }

const env = process.env
const assets = new Set<string>(JSON.parse(env.SITE_AVAILABLE_ASSETS ?? '[]'))
export const hasCases = [...assets].some(name => /^(case-a|other-service)-/.test(name))

export const SITE = {
  name: env.SITE_NAME?.trim() || '微信第三方平台',
  operator: env.SITE_OPERATOR?.trim(),
  description: '为公众号与小程序提供授权托管、代码发布和消息转发的微信第三方平台。',
  icp: env.SITE_ICP?.trim(),
  police: env.SITE_POLICE?.trim(),
  email: env.SITE_EMAIL?.trim(),
  wechat: env.SITE_WECHAT?.trim(),
  qq: env.SITE_QQ?.trim(),
} as const

export function siteAsset(filename: string) {
  return assets.has(filename) ? `/site-assets/${filename}` : undefined
}
