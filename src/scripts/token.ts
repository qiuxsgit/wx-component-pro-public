export const tokenPath = '/api/v1/integration/authorizer-access-token'

function hex(bytes: Uint8Array) {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
}

export async function sign(key: string, secret: string, timestamp: string, nonce: string, body: string) {
  const encoder = new TextEncoder()
  const input = ['POST', tokenPath, key, timestamp, nonce, body].join('\n')
  const hmac = await crypto.subtle.importKey('raw', encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return hex(new Uint8Array(await crypto.subtle.sign('HMAC', hmac, encoder.encode(input))))
}

export async function tokenRequest(origin: string, key: string, secret: string, appid: string) {
  const timestamp = String(Math.floor(Date.now() / 1000))
  const nonce = hex(crypto.getRandomValues(new Uint8Array(16)))
  const body = JSON.stringify({ appid })
  return new Request(origin + tokenPath, {
    method: 'POST',
    credentials: 'omit',
    redirect: 'error',
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      'X-Access-Key': key,
      'X-Timestamp': timestamp,
      'X-Nonce': nonce,
      'X-Signature': await sign(key, secret, timestamp, nonce, body),
    },
    body,
  })
}
