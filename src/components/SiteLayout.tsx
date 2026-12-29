import React, { useEffect, useState } from 'react'
import { Menu, X, Heart, Copy, Check, QrCode } from 'lucide-react'
import { navigateTo, siteConfig } from '../config/siteConfig'

interface SiteLayoutProps {
  children: React.ReactNode
  activePath?: string
}

const NAV_ITEMS = [
  { label: 'Tools', path: '/tools' },
  { label: 'Download', path: '/download' },
  { label: 'Guides', path: '/guides' },
  { label: 'Help', path: '/help' },
]

export const SiteLayout: React.FC<SiteLayoutProps> = ({ children, activePath = '/' }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [donateOpen, setDonateOpen] = useState(false)
  const [copiedUpi, setCopiedUpi] = useState(false)
  const [qrImgError, setQrImgError] = useState(false)

  useEffect(() => {
    const onOpenDonate = () => setDonateOpen(true)
    window.addEventListener('open-donate-modal', onOpenDonate)
    return () => window.removeEventListener('open-donate-modal', onOpenDonate)
  }, [])

  const go = (path: string) => {
    setMobileMenuOpen(false)
    navigateTo(path)
  }

  const handleCopyUpi = () => {
    navigator.clipboard.writeText(siteConfig.support.upiId)
    setCopiedUpi(true)
    setTimeout(() => setCopiedUpi(false), 2000)
  }

  return (
    <div className="min-h-screen bg-white text-[#1d1d1f] antialiased selection:bg-blue-600 selection:text-white flex flex-col">
      {/* Apple-style Frosted Glass Sticky Navbar */}
      <header className="sticky top-0 z-50 border-b border-black/[0.06] bg-white/80 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <button
            type="button"
            onClick={() => go('/')}
            className="flex items-center gap-2.5 text-left group"
          >
            <img
              src="/logo.png"
              alt="Sam Auto Print Logo"
              className="h-7 w-7 rounded-lg object-contain shadow-sm ring-1 ring-black/5"
            />
            <span className="text-[15px] font-semibold tracking-tight text-[#1d1d1f]">
              {siteConfig.brandName}
            </span>
          </button>

          {/* Desktop Center Nav */}
          <nav className="hidden md:flex items-center gap-7">
            {NAV_ITEMS.map(item => {
              const isActive = activePath.startsWith(item.path)
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => go(item.path)}
                  className={`text-xs font-medium tracking-tight transition-colors ${
                    isActive
                      ? 'text-[#0071e3]'
                      : 'text-[#1d1d1f]/75 hover:text-[#1d1d1f]'
                  }`}
                >
                  {item.label}
                </button>
              )
            })}
          </nav>

          {/* Right CTA + Mobile Menu Toggle */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDonateOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3.5 py-1.5 text-xs font-medium text-rose-600 transition-all hover:bg-rose-100 active:scale-[0.98]"
            >
              <Heart className="h-3.5 w-3.5 fill-rose-500 text-rose-500" />
              Donate
            </button>
            <button
              type="button"
              onClick={() => go('/shop-panel')}
              className="hidden sm:inline-flex items-center rounded-full bg-[#1d1d1f] px-4 py-1.5 text-xs font-medium text-white transition-all hover:bg-[#333336] active:scale-[0.98]"
            >
              Shopkeeper Login
            </button>
            <button
              type="button"
              aria-label="Toggle Menu"
              onClick={() => setMobileMenuOpen(v => !v)}
              className="inline-flex md:hidden h-9 w-9 items-center justify-center rounded-full border border-black/10 text-[#1d1d1f]"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-black/[0.06] bg-white/95 backdrop-blur-xl px-4 py-4 space-y-1">
            {NAV_ITEMS.map(item => (
              <button
                key={item.path}
                type="button"
                onClick={() => go(item.path)}
                className={`block w-full rounded-xl px-3 py-2.5 text-left text-sm font-medium ${
                  activePath.startsWith(item.path)
                    ? 'bg-blue-50 text-[#0071e3]'
                    : 'text-[#1d1d1f] hover:bg-slate-100'
                }`}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => go('/shop-panel')}
              className="mt-2 block w-full rounded-full bg-[#1d1d1f] px-4 py-2.5 text-center text-sm font-medium text-white"
            >
              Shopkeeper Login
            </button>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Minimalist Apple-style Footer */}
      <footer className="border-t border-black/[0.06] bg-[#f5f5f7] text-[#6e6e73]">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4 pb-8 border-b border-black/[0.08]">
            <div>
              <h3 className="text-xs font-semibold text-[#1d1d1f] mb-3">Product</h3>
              <ul className="space-y-2 text-xs">
                <li><button type="button" onClick={() => go('/')} className="hover:text-[#1d1d1f]">Home</button></li>
                <li><button type="button" onClick={() => go('/download')} className="hover:text-[#1d1d1f]">Download App</button></li>
                <li><button type="button" onClick={() => go('/shop-panel')} className="hover:text-[#1d1d1f]">Shopkeeper Login</button></li>
              </ul>
            </div>
            <div>
              <h3 className="text-xs font-semibold text-[#1d1d1f] mb-3">Free Print Tools</h3>
              <ul className="space-y-2 text-xs">
                <li><button type="button" onClick={() => go('/tools')} className="hover:text-[#1d1d1f]">ID Card A4 Sheet Maker</button></li>
                <li><button type="button" onClick={() => go('/tools')} className="hover:text-[#1d1d1f]">Passport Photo Maker</button></li>
                <li><button type="button" onClick={() => go('/tools')} className="hover:text-[#1d1d1f]">Image to PDF & Compressor</button></li>
              </ul>
            </div>
            <div>
              <h3 className="text-xs font-semibold text-[#1d1d1f] mb-3">Resources</h3>
              <ul className="space-y-2 text-xs">
                <li><button type="button" onClick={() => go('/guides')} className="hover:text-[#1d1d1f]">Printing Guides</button></li>
                <li><button type="button" onClick={() => go('/help')} className="hover:text-[#1d1d1f]">Help & Troubleshooting</button></li>
                <li><button type="button" onClick={() => go('/about')} className="hover:text-[#1d1d1f]">About Sam Auto Print</button></li>
              </ul>
            </div>
            <div>
              <h3 className="text-xs font-semibold text-[#1d1d1f] mb-3">Legal & Contact</h3>
              <ul className="space-y-2 text-xs">
                <li><button type="button" onClick={() => go('/privacy-policy')} className="hover:text-[#1d1d1f]">Privacy Policy</button></li>
                <li><button type="button" onClick={() => go('/terms')} className="hover:text-[#1d1d1f]">Terms of Service</button></li>
                <li>
                  <a href={`mailto:${siteConfig.creator.email}`} className="hover:text-[#1d1d1f]">
                    {siteConfig.creator.email}
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-[11px]">
            <p>
              © {new Date().getFullYear()} {siteConfig.brandName} ({siteConfig.domain.replace('https://', '')}). All rights reserved.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <span>Built by <strong className="font-medium text-[#1d1d1f]">{siteConfig.creator.name}</strong></span>
              <a href={siteConfig.creator.githubUrl} target="_blank" rel="noreferrer" className="hover:text-[#1d1d1f]">
                GitHub
              </a>
              <a href={siteConfig.creator.instagramUrl} target="_blank" rel="noreferrer" className="hover:text-[#1d1d1f]">
                Instagram ({siteConfig.creator.instagramHandle})
              </a>
            </div>
          </div>
        </div>
      </footer>

      {/* Donate / Support Modal */}
      {donateOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={() => setDonateOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-2xl ring-1 ring-black/[0.06] relative"
            onClick={e => e.stopPropagation()}
          >
            <button
              type="button"
              aria-label="Close Donate Modal"
              onClick={() => setDonateOpen(false)}
              className="absolute right-4 top-4 rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="mx-auto inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1 text-[11px] font-semibold text-rose-600">
              <Heart className="h-3.5 w-3.5 fill-rose-500 text-rose-500" />
              Support Sam Auto Print
            </div>

            <h3 className="mt-3 text-lg font-semibold text-[#1d1d1f]">
              Donate to {siteConfig.creator.name}
            </h3>
            <p className="mt-1 text-xs text-[#6e6e73]">
              Scan with any UPI app (PhonePe, GPay, Paytm) to support free development.
            </p>

            <div className="mt-4 inline-block rounded-2xl bg-gradient-to-br from-indigo-500/10 via-[#fbfbfd] to-purple-500/10 p-2.5 ring-1 ring-black/[0.06]">
              <div className="rounded-xl bg-white p-2.5 shadow-sm">
                {!qrImgError ? (
                  <img
                    src={siteConfig.support.qrImagePath}
                    alt="Support Sam Auto Print UPI QR"
                    onError={() => setQrImgError(true)}
                    className="w-44 max-h-56 rounded-lg object-contain mx-auto"
                  />
                ) : (
                  <div className="h-36 w-36 flex flex-col items-center justify-center text-[11px] text-[#6e6e73] border border-dashed border-black/15 rounded-lg p-3">
                    <QrCode className="h-8 w-8 text-[#0071e3] mb-1.5 opacity-70" />
                    <span>public/donate-qr.png</span>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-black/10 bg-[#fbfbfd] px-3 py-1.5">
              <span className="font-mono text-xs font-semibold text-[#1d1d1f] select-all">
                {siteConfig.support.upiId}
              </span>
              <button
                type="button"
                onClick={handleCopyUpi}
                className="inline-flex items-center gap-1 rounded-full bg-[#0071e3] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#0077ed]"
              >
                {copiedUpi ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                {copiedUpi ? 'Copied!' : 'Copy UPI'}
              </button>
            </div>

            <div className="mt-4 pt-3 border-t border-black/[0.06]">
              <button
                type="button"
                onClick={() => {
                  setDonateOpen(false)
                  go('/help')
                }}
                className="text-xs font-medium text-[#0071e3] hover:underline"
              >
                View Supporters Wall &amp; Help →
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
