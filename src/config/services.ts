import { products, ai } from '@/config/products'

// 旧服务页的外部深链继续有效。
export const services = [
  { id: 'authorization', title: '账号授权', href: '/products/team/', summary: '由微信账号管理员确认授权，在工作空间为团队成员分配可操作的账号。' },
  ...products.map(product => ({
    id: product.slug === 'mini-program' ? 'release' : product.slug,
    title: product.title,
    href: `/products/${product.slug}/`,
    summary: product.description,
  })),
  { id: ai.slug, title: ai.title, href: '/ai/', summary: ai.description },
  { id: 'events', title: '消息与事件转发', href: '/products/open-platform/', summary: '按账号配置接收地址，业务服务可在收到消息的同时返回被动回复。' },
]
