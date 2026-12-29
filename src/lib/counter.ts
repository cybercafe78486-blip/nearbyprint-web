export function documentPath(raw: string, base: string, shop: string) {
  const url = new URL(raw)
  const prefix = '/storage/v1/object/public/temp_docs/'
  if (!shop || url.origin !== new URL(base).origin || url.protocol !== 'https:' ||
      url.username || url.password || !url.pathname.startsWith(prefix)) throw Error('Unexpected storage URL')
  const path = decodeURIComponent(url.pathname.slice(prefix.length))
  const parts = path.split('/')
  if (parts.length !== 2 || parts[0] !== shop || !/^[0-9]+_[a-zA-Z0-9_.-]+$/.test(parts[1]))
    throw Error('Invalid shop or document')
  return path
}

export function estimate(pages: number, copies: number, price: number) {
  if (![pages,copies].every(n=>Number.isInteger(n) && n>=1 && n<=10000) ||
      !Number.isFinite(price) || price<0 || price>100000) return '—'
  return '₹' + (pages*copies*Math.round(price*100)/100).toFixed(2)
}
