import Nav from './Nav.jsx'
import Footer from './Footer.jsx'
import useMeta from '../hooks/useMeta.js'
import { CONTACT } from '../config/contact.js'

// Shared template for the £99 one-off website landing pages (/electricians,
// /hotels). Content comes from src/config/trades/. The free mockup CTA links
// into the existing homepage enquiry form with Website Machine preselected.
const MOCKUP_HREF = '/?service=website#enquiry'

const PRIMARY =
  'inline-flex items-center justify-center gap-2 rounded-full px-6 py-3.5 font-semibold text-[15px] transition-all duration-200 active:scale-[0.98] bg-brand-gradient text-ink shadow-lg shadow-signal/25 hover:-translate-y-px hover:shadow-xl hover:shadow-signal/30'

function Dot({ className = 'bg-live' }) {
  return <span className={`mt-1.5 w-1.5 h-1.5 rounded-full shrink-0 ${className}`} />
}

export default function TradeWebsiteLanding({ config }) {
  useMeta(config.meta)

  return (
    <div className="min-h-dvh flex flex-col">
      <Nav />

      <main className="flex-1">
        {/* Hero */}
        <section className="max-w-6xl mx-auto px-5 sm:px-8 pt-14 pb-16 sm:pt-20 sm:pb-24 text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-ink-line px-3 py-1 font-mono text-[11px] tracking-widest text-paper-dim mb-6">
            <span className="w-1.5 h-1.5 rounded-full bg-signal" />
            {config.badge}
          </span>

          <h1 className="font-display text-4xl sm:text-5xl font-semibold leading-[1.08] text-balance mb-5 max-w-3xl mx-auto">
            {config.heroTitle}
            <br />
            <span className="text-signal">£99 one-off.</span>
          </h1>

          <p className="text-paper-dim text-base sm:text-lg leading-relaxed max-w-xl mx-auto mb-8">
            {config.heroBody}
          </p>

          <div className="flex flex-col sm:flex-row items-center gap-3 justify-center">
            <a href={MOCKUP_HREF} className={`${PRIMARY} w-full sm:w-auto`}>
              Get my free mockup
            </a>
            <a
              href="#offer"
              className="text-paper-dim text-sm font-medium hover:text-paper transition-colors px-2 py-3.5"
            >
              See what's included ↓
            </a>
          </div>

          <p className="text-paper-faint text-xs mt-5 font-mono tracking-wide">
            FREE MOCKUP · NO PAYMENT UP FRONT · BUILT FOR YOU
          </p>
        </section>

        {/* AI receptionist strip */}
        <section className="border-y border-ink-line/70 bg-ink-surface">
          <div className="max-w-6xl mx-auto px-5 sm:px-8 py-5 flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-4 text-center">
            <span className="font-mono text-[11px] tracking-widest text-paper-faint">
              AI RECEPTIONIST
            </span>
            <span className="text-paper-dim text-sm">{config.receptionistLine}</span>
            <a
              href={`tel:${CONTACT.phone}`}
              className="text-signal hover:text-signal-dim transition-colors font-semibold"
            >
              Hear it: {CONTACT.phoneDisplay}
            </a>
          </div>
        </section>

        {/* The offer */}
        <section id="offer" className="max-w-6xl mx-auto px-5 sm:px-8 py-16">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold mb-3 text-center">
            {config.offerHeading}
          </h2>
          <p className="text-paper-dim text-center mb-10 max-w-md mx-auto">{config.offerSub}</p>

          <div className="max-w-sm mx-auto rounded-2xl border border-signal/30 bg-ink-surface overflow-hidden shadow-2xl shadow-black/30">
            <div className="px-7 pt-7 pb-6">
              <span className="font-mono text-[11px] tracking-widest text-signal">
                {config.offerLabel}
              </span>
              <div className="flex items-baseline gap-2 mt-3">
                <span className="font-display text-4xl font-semibold">£99</span>
                <span className="text-paper-dim text-sm">one-off</span>
              </div>
            </div>

            <ul className="px-7 py-6 space-y-3 text-sm text-paper-dim border-t border-dashed border-ink-line">
              {config.offerFeatures.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <Dot />
                  {item}
                </li>
              ))}
            </ul>

            <div className="px-7 pb-7">
              <a href={MOCKUP_HREF} className={`${PRIMARY} w-full`}>
                Get my free mockup
              </a>
            </div>
          </div>

          {config.offerNote && (
            <p className="text-paper-dim text-sm text-center mt-6 max-w-lg mx-auto leading-relaxed">
              {config.offerNote}
            </p>
          )}
        </section>

        {/* What's included */}
        <section className="max-w-6xl mx-auto px-5 sm:px-8 py-16 border-t border-ink-line/70">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold mb-10 text-center">
            What's included
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-5">
            {config.included.map((item) => (
              <div key={item.title} className="rounded-2xl border border-ink-line bg-ink-surface p-6">
                <h3 className="font-display font-semibold text-lg mb-2">{item.title}</h3>
                <p className="text-paper-dim text-sm leading-relaxed">{item.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section className="max-w-6xl mx-auto px-5 sm:px-8 py-16 border-t border-ink-line/70">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold mb-10 text-center">
            How it works
          </h2>
          <div className="grid sm:grid-cols-3 gap-8 sm:gap-6">
            {config.steps.map((s, i) => (
              <div key={s.title}>
                <span className="font-mono text-signal text-sm tracking-widest">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <h3 className="font-display font-semibold text-lg mt-2 mb-2">{s.title}</h3>
                <p className="text-paper-dim text-sm leading-relaxed">{s.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Final CTA */}
        <section className="max-w-6xl mx-auto px-5 sm:px-8 py-16 border-t border-ink-line/70">
          <div className="max-w-3xl mx-auto text-center rounded-2xl border border-signal/30 bg-ink-surface p-8 sm:p-10 shadow-2xl shadow-black/20">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold mb-3">
              {config.finalHeading}
            </h2>
            <p className="text-paper-dim text-sm sm:text-base leading-relaxed mb-7 max-w-xl mx-auto">
              Tell us about your business and we'll send you a free mockup. You only pay the £99
              if you want to go ahead.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <a href={MOCKUP_HREF} className={`${PRIMARY} w-full sm:w-auto`}>
                Get my free mockup
              </a>
              <a
                href={`tel:${CONTACT.phone}`}
                className="text-signal hover:text-signal-dim transition-colors font-medium"
              >
                Hear it: {CONTACT.phoneDisplay}
              </a>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}
