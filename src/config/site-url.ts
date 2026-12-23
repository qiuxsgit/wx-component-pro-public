// 与构建脚本共用，排除浏览器会自行补齐的残缺地址。
export function parseSiteURL(value: unknown) {
  if (typeof value !== 'string' || /[\\\s]/.test(value) || !/^https?:\/\/[^/?#@]+(?:[/?#]|$)/i.test(value)) return null
  try {
    return new URL(value)
  } catch {
    return null
  }
}
