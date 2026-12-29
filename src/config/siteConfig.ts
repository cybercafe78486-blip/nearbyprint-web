export const siteConfig = {
  brandName: 'Sam Auto Print',
  domain: 'https://nearbyprint-web.vercel.app',
  tagline: 'Print from anywhere in the shop. Zero cables. Zero Wi-Fi passwords.',
  creator: {
    name: 'Nootan Rajput',
    role: 'Creator & Lead Developer',
    email: 'imnootan@outlook.in',
    githubUrl: 'https://github.com/imnootan',
    githubHandle: '@imnootan',
    instagramHandle: '@withnootan',
    instagramUrl: 'https://instagram.com/withnootan',
  },
  support: {
    upiId: 'Q004330286@ybl',
    qrImagePath: '/donate-qr.png',
  },
  github: {
    repoOwner: 'cybercafe78486-blip',
    repoName: 'nearbyprint-web',
    releasesApiUrl: 'https://api.github.com/repos/cybercafe78486-blip/nearbyprint-web/releases/latest',
    releasesPageUrl: 'https://github.com/cybercafe78486-blip/nearbyprint-web/releases/latest',
    fallbackVersion: 'v0.3.0',
    fallbackWindowsUrl: 'https://github.com/cybercafe78486-blip/nearbyprint-web/releases/download/v0.3.0/Sam-Auto-Print-0.3.0-x64-setup.exe',
    fallbackMacUrl: 'https://github.com/cybercafe78486-blip/nearbyprint-web/releases/latest',
  },
  adsense: {
    // Replace with your approved AdSense publisher ID (e.g. 'ca-pub-1234567890123456')
    clientId: '',
    defaultSlot: '0000000000',
  },
} as const

export function navigateTo(path: string) {
  if (typeof window === 'undefined') return
  if (window.location.pathname + window.location.search === path) {
    window.scrollTo({ top: 0, behavior: 'smooth' })
    return
  }
  window.history.pushState({}, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

const DEFAULT_ADMIN_EMAILS = ['menootankumar@gmail.com']

function parseAdminEmails(): string[] {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env
  const raw = env?.VITE_ADMIN_EMAILS
  if (!raw || !raw.trim()) {
    return DEFAULT_ADMIN_EMAILS
  }
  const parsed = raw
    .split(',')
    .map(email => email.trim().toLowerCase())
    .filter(Boolean)
  return parsed.length > 0 ? parsed : DEFAULT_ADMIN_EMAILS
}

export const ADMIN_EMAILS: string[] = parseAdminEmails()

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false
  return ADMIN_EMAILS.includes(email.trim().toLowerCase())
}
