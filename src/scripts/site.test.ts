import { describe, expect, it } from 'vitest'
import { parseSiteURL } from '../config/site-url'
import { accountLinks, filings } from './site'

describe('站点配置', () => {
  it('旧配置和未完成初始化的备案不覆盖原有信息', () => {
    expect(filings({})).toBeNull()
    expect(filings({ icp_number: ' ', police_number: '' })).toBeNull()
  })

  it('有效配置整体替换，清除公安备案时不保留旧号码或图标', () => {
    const record = filings({ icp_number: ' ICP ', icp_url: '', police_number: '' })!
    expect(record.icp).toEqual({ text: 'ICP', href: 'https://beian.miit.gov.cn/' })
    expect(record.police).toBeNull()
  })

  it('查询地址保留路径、参数和片段，公安图标失效不影响编号', () => {
    const href = 'https://example.org/path?v=1#/query/webSearch?key=2'
    const record = filings({
      icp_number: 'ICP', police_number: '公安', police_url: href, police_icon_url: null,
    })!
    expect(record.police).toEqual({ text: '公安', href, icon: null })
    expect(filings({ icp_number: 'ICP', police_number: '公安' })?.police?.href)
      .toBe('https://beian.mps.gov.cn/#/query/webSearch')
  })

  it.each(['javascript:alert(1)', '//example.org', 'https://user:pass@example.org',
    'https:/example.org', 'https://', 'https://@example.org', 'https:\\\\example.org',
    'https://example.org/path\nname', 'https://example.org/test\\page'])(
    '拒绝无效地址 %s', value => {
      expect(parseSiteURL(value)).toBeNull()
      expect(filings({ icp_number: 'ICP', icp_url: value })?.icp.href).toBeNull()
    })
  it('备案查询只允许 HTTPS', () => {
    expect(filings({ icp_number: 'ICP', icp_url: 'http://example.org/' })?.icp.href).toBeNull()
  })
})

describe('账号入口', () => {
  const url = 'https://console.example.org/'
  it('工作台未配置或地址无效时隐藏全部入口', () => {
    expect(accountLinks('')).toBeNull()
    expect(accountLinks('data:text/html,example')).toBeNull()
  })
  it('未登录或服务端返回未脱敏号码时只提供登录与注册', () => {
    for (const session of [null, { phone_masked: '12345678901' }]) {
      const links = accountLinks(url, session)!
      expect(links.primary).toEqual({ label: '立即注册', href: url + 'register' })
      expect(links.login).toBe(url + 'login')
      expect(links.account).toBeNull()
    }
  })
  it('登录后改为工作台和个人资料入口', () => {
    const phone = '123****0000'
    const links = accountLinks(url, { phone_masked: phone, nickname: ' 示例 ' })!
    expect(links.primary).toEqual({ label: '进入工作台', href: url })
    expect(links.login).toBeNull()
    expect(links.account).toEqual({ href: url + 'settings/profile', phone, nickname: '示例' })
  })
})
