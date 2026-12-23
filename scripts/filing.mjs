import { parseSiteURL } from '../src/config/site-url.ts'

function secureURL(value) {
  const url = parseSiteURL(value)
  if (url?.protocol !== 'https:') {
    throw new Error('请核对公开站地址和已保存的备案查询链接，需为不带凭据的 HTTPS 地址')
  }
  return url
}

// 只取当前域名的备案快照，不把接口的图片签名地址写进静态文件。
export async function loadFiling(siteURL, expectedICP, request = fetch) {
  const { origin } = secureURL(siteURL)
  const response = await request(origin + '/api/public/v1/site', {
    credentials: 'omit', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(10000),
  })
  if (!response.ok) throw new Error('读取公开站备案信息失败，HTTP ' + response.status)
  const { code, data } = await response.json()
  const icp = data?.icp_number?.trim()
  if (code !== 200 || !icp) throw new Error('目标站点缺少已保存的 ICP 备案号')
  if (expectedICP?.trim() && expectedICP.trim() !== icp) throw new Error('SITE_ICP 与目标站点的备案号不一致')
  const police = data.police_number?.trim() || ''
  return {
    SITE_ICP: icp,
    SITE_ICP_URL: secureURL(data.icp_url).href,
    SITE_POLICE: police,
    SITE_POLICE_URL: police ? secureURL(data.police_url).href : '',
  }
}
