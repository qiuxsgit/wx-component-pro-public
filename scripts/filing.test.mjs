import { describe, expect, it, vi } from 'vitest'
import { spawnSync } from 'node:child_process'
import { loadFiling } from './filing.mjs'

const entry = {
  icp_number: '示例ICP备00000000号-1',
  icp_url: 'https://beian.miit.gov.cn/',
  police_number: '示例公网安备00000000000000号',
  police_url: 'https://beian.mps.gov.cn/#/query/webSearch?code=00000000000000',
}
const reply = data => vi.fn(async () => Response.json({ code: 200, data }))

describe('正式公开站备案预检', () => {
  it('严格构建缺少目标站点时不能用静态备案号代替预检', () => {
    const build = spawnSync(process.execPath, ['scripts/build.mjs'], {
      env: { SITE_REQUIRE_CONFIG: '1', SITE_ICP: entry.icp_number },
      encoding: 'utf8',
    })
    expect(build.status).toBe(1)
    expect(build.stderr).toMatch(/缺少公开站构建资料：.*SITE_PUBLIC_URL/)
  })

  it('从目标官网读取生效的编号和链接，不携带 Cookie、不跟随跳转', async () => {
    const request = reply(entry)
    const result = await loadFiling('https://example.org/', entry.icp_number, request)
    expect(request).toHaveBeenCalledWith('https://example.org/api/public/v1/site',
      expect.objectContaining({ credentials: 'omit', redirect: 'error' }))
    expect(result).toEqual({
      SITE_ICP: entry.icp_number, SITE_ICP_URL: entry.icp_url,
      SITE_POLICE: entry.police_number, SITE_POLICE_URL: entry.police_url,
    })
  })

  it('只设置 ICP 时不补回旧公安备案', async () => {
    const cfg = await loadFiling('https://example.org', undefined, reply({ ...entry, police_number: '' }))
    expect(cfg.SITE_POLICE).toBe('')
    expect(cfg.SITE_POLICE_URL).toBe('')
  })

  it('静态备案与目标站点不一致时阻止误发', async () => {
    await expect(loadFiling('https://example.org', '另一个站点', reply(entry))).rejects.toThrow('不一致')
  })

  it.each([
    { icp_number: '' }, { icp_url: 'javascript:alert(1)' }, { police_url: 'https://user:pass@example.org' },
    { icp_url: 'https:/example.org' }, { police_url: 'https://@example.org' },
    { icp_url: 'https://example.org/line\nbreak' },
  ])(
    '拒绝无效备案配置 %o', async change => {
      await expect(loadFiling('https://example.org', undefined, reply({ ...entry, ...change }))).rejects.toThrow()
    })
})
