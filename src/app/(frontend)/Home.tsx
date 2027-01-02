'use client'
import gsap from 'gsap'
import { agents } from './agents'
import Chat from './Chat'
import Theme from './Theme'
import LanguageToggle, { useLanguage, type LanguageCode } from './Language'
import Mascot from './Mascot'
import { hi } from '@/lib/i18n'
import Film from './Film'
import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, Menu, Play, Plus, X } from 'lucide-react'

const site = ''
const links = [
  ['how', 'How it works'],
  ['workspace', 'Workspace'],
  ['agents', 'AI agents'],
  ['pricing', 'Pricing'],
  ['faq', 'FAQ'],
]
const steps = [
  {
    agent: 2,
    title: 'Tell us about your business',
    copy: 'Start with a voice note. Tell Kito what you offer, what you need and who you want to reach.',
    rows: [
      ['You offer', 'Garments'],
      ['You need', 'Cotton fabric'],
      ['You want', 'More customers'],
    ],
  },
  {
    agent: 4,
    title: 'Connect both sides',
    copy: 'Echo finds customers, suppliers and partners. Moss connects supply with demand across the bridge.',
    rows: [
      ['Customers nearby', '12 matches'],
      ['Fabric suppliers', '5 matches'],
      ['Partner shops', '3 matches'],
    ],
  },
  {
    agent: 3,
    title: 'Work gets done',
    copy: 'Pico drafts messages and follow-ups. Tally checks the maths and Aster blocks hidden costs.',
    rows: [
      ['Message draft', 'Ready'],
      ['Margin check', 'Exact'],
      ['Hidden costs', 'Blocked'],
    ],
  },
  {
    agent: 5,
    title: 'You have the final say',
    copy: 'Review matches, drafts and costs in one place. Nothing is sent, spent or committed without your approval.',
    rows: [
      ['Best match', 'Café uniforms'],
      ['Expected value', '₹42,000'],
      ['Your approval', 'Required'],
    ],
  },
]
const faq = [
  [
    'Who is VyapaarSetu for?',
    'Any business owner: a tailor, kirana, service provider, seller, manufacturer, trader or marketplace. Tell the team about your business once, then it works on your behalf with your approval.',
  ],
  [
    'What is saved or shared?',
    'Signed-in workspaces save business requests, matches, decisions, preferences and recent chats. Export these from Account. AI is optional: enabling it shares recent context and attachments with the configured provider. Review Tools before sharing confidential information.',
  ],
  [
    'Are matches real today?',
    'Not yet. Matches and offers in the demo are simulated and labelled. You can explore the full workspace without contacting anyone or paying anything.',
  ],
  [
    'What do other businesses see?',
    'Your private requests stay in your account. Only details you approve are shared with a match.',
  ],
  [
    'Can the agents spend my money?',
    'No. Approvals record your decision. Nothing is sent, spent or committed without your approval, and payments stay with you.',
  ],
  [
    'How does the Business Bridge work?',
    'One side has supply, the other side has demand. VyapaarSetu sits between them, finds the right match and helps both sides move forward with clear maths and approval.',
  ],
  [
    'Which languages are supported?',
    'English and Hindi are available for the landing, onboarding and workspace key flows, with voice in English or Hindi where your browser supports it. More regional languages are being added honestly, one flow at a time.',
  ],
]
export function Brand() {
  return (
    <a href="/" className="brand">
      <svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
        <path fill="#ff6434" d="M1 7H12Q17 7 20 14L29 34L25 44Q18 44 15 37Z" />
        <path fill="#ffae53" d="M19 42Q23 40 26 29L32 12Q34 5 42 5H48L33 38Q29 47 19 42" />
      </svg>{' '}
      <span>VyapaarSetu</span>
    </a>
  )
}
function Signup({ language = 'en' }: { language?: LanguageCode }) {
  return (
    <a className="btn black" href={`${site}/signup`}>
      {language === 'hi' ? hi.nav.getStarted : 'Get started'} <ArrowUpRight size={19} />
    </a>
  )
}
function Header({ language, choose }: { language: LanguageCode; choose: (language: LanguageCode) => void }) {
  const [open, toggle] = useState(false)
  const [active, setActive] = useState(false)
  useEffect(() => {
    fetch('/workspace')
      .then((r) => r.json())
      .then((d) => setActive(!!d.active))
      .catch(() => {})
  }, [])
  return (
    <header
      onKeyDown={(e) => {
        if (e.key === 'Escape') toggle(false)
      }}
    >
      <Brand />
      <nav className={open ? 'open' : ''} onClick={() => toggle(false)}>
        {links.map(([id, label]) => (
          <a key={id} href={`#${id}`}>
            {language === 'hi' ? hi.nav[id as keyof typeof hi.nav] : label}
          </a>
        ))}
        <a className="mobile" href={active ? '/dashboard' : '/login'}>
          {active
            ? language === 'hi'
              ? hi.nav.dashboard
              : 'Dashboard'
            : language === 'hi'
              ? hi.nav.signIn
              : 'Sign in'}
        </a>
      </nav>
      <div className="flex items-center gap-4">
        <LanguageToggle language={language} choose={choose} />
        <Theme language={language} />
        {active ? (
          <a href="/dashboard" className="btn black">
            {language === 'hi' ? hi.nav.dashboard : 'Dashboard'} <ArrowUpRight size={18} />
          </a>
        ) : (
          <>
            <a className="login" href={active ? '/dashboard' : '/login'}>
              {active
                ? language === 'hi'
                  ? hi.nav.dashboard
                  : 'Dashboard'
                : language === 'hi'
                  ? hi.nav.signIn
                  : 'Sign in'}
            </a>
            <Signup language={language} />
          </>
        )}
        <button
          aria-label={language === 'hi' ? hi.nav.toggleNavigation : 'Toggle navigation'}
          className="mobile"
          aria-expanded={open}
          onClick={() => toggle(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
    </header>
  )
}
function Quote({ step, language = 'en' }: { step: number; language?: LanguageCode }) {
  const { agent } = steps[step]
  const rows = language === 'hi' ? hi.landing.steps[step].rows : steps[step].rows
  return (
    <div key={step} className="quote">
      <div className="flex items-center gap-4 mb-6">
        <span className="w-24 shrink-0">
          <Mascot index={agent} />
        </span>
        <div>
          <strong>{agents[agent][0]}</strong>
          <small>{language === 'hi' ? hi.landing.exampleBusiness : 'Example business'} · 0{step + 1} / 04</small>
        </div>
      </div>
      {rows.map(([name, cost]) => (
        <div className="row" key={name}>
          <span>{name}</span>
          <b>{cost}</b>
        </div>
      ))}
    </div>
  )
}
function Demo({ close, language = 'en' }: { close: () => void; language?: LanguageCode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [step, set] = useState(0)
  const [result, finish] = useState('')
  useEffect(() => {
    ref.current?.showModal()
    return () => ref.current?.close()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
      aria-label={language === 'hi' ? hi.landing.demo.label : 'Interactive business demo'}
    >
      <div className="demo">
        <div className="flex justify-between items-center">
          <small>{language === 'hi' ? hi.landing.demo.small : 'Simulated business demo'}</small>
          <button aria-label={language === 'hi' ? hi.landing.demo.close : 'Close demo'} onClick={close}>
            <X />
          </button>
        </div>
        <div aria-live="polite">
          <h3>{result || (language === 'hi' ? hi.landing.steps[step].title : steps[step].title)}</h3>
          <p>
            {result
              ? language === 'hi'
                ? hi.landing.demo.resultCopy
                : 'This was a simulation. Nobody was contacted and no payment was made.'
              : language === 'hi'
                ? hi.landing.steps[step].copy
                : steps[step].copy}
          </p>
        </div>
        {!result && (
          <>
            <Quote step={step} language={language} />
            <div className="mt-5">
              <Chat index={steps[step].agent} key={step} example language={language} />
            </div>
          </>
        )}
        <div className="flex gap-3 items-center mt-6">
          {result ? (
            <>
              <button
                className="btn outlineBtn"
                onClick={() => {
                  finish('')
                  set(0)
                }}
              >
                {language === 'hi' ? hi.landing.demo.replay : 'Replay'}
              </button>
              <Signup language={language} />
            </>
          ) : (
            <>
              {step > 0 && (
                <button aria-label={language === 'hi' ? hi.landing.demo.previous : 'Previous step'} onClick={() => set(step - 1)}>
                  <ArrowLeft />
                </button>
              )}
              {step < 3 ? (
                <button className="btn black ml-auto" onClick={() => set(step + 1)}>
                  {language === 'hi'
                    ? hi.landing.demo.next[step]
                    : ['Find matches', 'Draft next step', 'Review'][step]}{' '}
                  <ArrowRight size={18} />
                </button>
              ) : (
                <>
                  <button
                    className="ml-auto"
                    onClick={() =>
                      finish(language === 'hi' ? hi.landing.demo.declined : 'Match declined')
                    }
                  >
                    {language === 'hi' ? hi.landing.demo.decline : 'Decline'}
                  </button>
                  <button
                    className="btn black"
                    onClick={() =>
                      finish(
                        language === 'hi'
                          ? hi.landing.demo.approved
                          : 'Approved · ready when you are',
                      )
                    }
                  >
                    {language === 'hi' ? hi.landing.demo.approve : 'Approve'} <Check size={18} />
                  </button>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </dialog>
  )
}

export default function App() {
  const { language, choose: chooseLanguage } = useLanguage()
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const ctx = gsap.context(() => {
      gsap
        .timeline()
        .from('.splash path', {
          y: 35,
          opacity: 0,
          stagger: 0.085,
          duration: 0.44,
          ease: 'back.out(2)',
        })
        .from('.splash span', { opacity: 0, x: 25, duration: 0.34 }, 0.3)
        .to('.splash', { yPercent: -101, duration: 0.52, ease: 'power3.inOut' }, 0.88)
        .from('.intro>*', { y: 22, opacity: 0, stagger: 0.08, duration: 0.5 }, 1.1)
    })
    return () => ctx.revert()
  }, [])
  const [units, amount] = useState(1000)
  const [demo, show] = useState(false)
  const [step, setStep] = useState(0)
  const [selected, choose] = useState(2)
  const play = (
    <button className="btn orange" onClick={() => show(true)}>
      <Play size={17} fill="currentColor" />
      {language === 'hi' ? hi.landing.tryDemo : 'Try the demo'}
    </button>
  )
  return (
    <div id="top">
      <div className="splash" aria-hidden="true" inert>
        <Brand />
      </div>
      <div className="dawn">
        <Header language={language} choose={chooseLanguage} />
        <section className="hero">
          <div className="intro">
            <h1>
              {language === 'hi' ? (
                <>
                  {hi.hero.line1}
                  <br />
                  {hi.hero.line2}
                  <br />
                  <em>{hi.hero.line3}</em>
                </>
              ) : (
                <>
                  Any business.
                  <br />
                  Your own
                  <br />
                  <em>team.</em>
                </>
              )}
            </h1>
            <p>
              {language === 'hi'
                ? hi.hero.copy
                : 'VyapaarSetu means Business Bridge. Your personal AI agent team connects supply and demand, finds customers, suppliers and partners, and does almost all the business work with your approval.'}
            </p>
            <div className="actions">
              <a className="btn orange" href="/preview">
                {language === 'hi' ? hi.hero.tryWorkspace : 'Try the workspace'} <ArrowUpRight size={18} />
              </a>
              <Film language={language} />
            </div>
          </div>
        </section>
      </div>
      <main>
        <section id="how" className="dark">
          <div className="wrap split">
            <div>
              <small>{language === 'hi' ? hi.landing.howSmall : 'How it works · simulated example'}</small>
              <h2>
                {language === 'hi' ? hi.landing.howTitleA : 'One business.'}
                <br />
                {language === 'hi' ? hi.landing.howTitleB : 'One'}{' '}
                <em>{language === 'hi' ? hi.landing.howTitleEm : 'bridge.'}</em>
              </h2>
              {steps.map(({ title, copy }, i) => (
                <div className="step" key={title}>
                  <button aria-expanded={step === i} onClick={() => setStep(i)}>
                    <span>0{i + 1}</span>
                    {language === 'hi' ? hi.landing.steps[i].title : title}
                    <ArrowRight size={21} />
                  </button>
                  {step === i && <p>{language === 'hi' ? hi.landing.steps[i].copy : copy}</p>}
                </div>
              ))}
            </div>
            <div className="flex flex-col items-center gap-8">
              <Quote step={step} language={language} />
              {play}
            </div>
          </div>
        </section>
        <section id="agents" className="wrap text-center">
          <small>{language === 'hi' ? hi.landing.agentsSmall : 'Meet the agents'}</small>
          <h2>
            {language === 'hi' ? hi.landing.agentsTitleA : 'Six specialists.'}{' '}
            <em>{language === 'hi' ? hi.landing.agentsTitleEm : 'One team.'}</em>
          </h2>
          <div className="roster">
            {agents.map(([name], i) => (
              <button key={name} aria-pressed={selected === i} onClick={() => choose(i)}>
                <Mascot index={i} />
                {name}
              </button>
            ))}
          </div>
          <div className="bio" key={selected} aria-live="polite">
            <h3>{language === 'hi' ? hi.landing.agentJobs[selected] : agents[selected][1]}</h3>
            <p>{language === 'hi' ? hi.landing.agentBios[selected] : agents[selected][2]}</p>
            <div className="mt-6">
              <Chat index={selected} language={language} />
            </div>
          </div>
        </section>
        <Showcase language={language} />
        <section className="wrap">
          <small>{language === 'hi' ? hi.landing.briefs.small : 'Business briefs'}</small>
          <h2>
            {language === 'hi' ? hi.landing.briefs.titleA : 'What do you'}{' '}
            <em>{language === 'hi' ? hi.landing.briefs.titleEm : 'need?'}</em>
          </h2>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              ['Tailor', 'Find customers for uniforms and a reliable fabric supplier.'],
              ['Kirana', 'Find stock, compare costs and reach nearby buyers.'],
              ['Service provider', 'Find clients and draft my first message to them.'],
            ].map(([title, q], i) => (
              <a
                key={title}
                href={'/preview?brief=' + encodeURIComponent(q)}
                className="border-t border-current/30 pt-6 group"
              >
                <h3 className="flex justify-between">
                  {language === 'hi' ? hi.landing.briefs.cards[i][0] : title}
                  <ArrowUpRight className="group-hover:translate-x-1 transition" />
                </h3>
                <p>{language === 'hi' ? hi.landing.briefs.cards[i][1] : q}</p>
              </a>
            ))}
          </div>
        </section>
        <section className="dark">
          <div className="wrap split">
            <h2>
              {language === 'hi' ? hi.landing.before.titleA : 'Before you'}{' '}
              <em>{language === 'hi' ? hi.landing.before.titleEm : 'approve.'}</em>
            </h2>
            <div>
              {[
                'Check the full cost, margin and hidden charges.',
                'Confirm who the match is and what happens next.',
                'Review the draft. Nothing sends without your approval.',
              ].map((x, i) => (
                <div key={x} className="flex gap-4 py-5 border-b border-white/25 text-lg">
                  <Check className="shrink-0 text-orange-400" />
                  {language === 'hi' ? hi.landing.before.items[i] : x}
                </div>
              ))}
            </div>
          </div>
        </section>
        <section className="wrap split" id="estimate">
          <div>
            <small>{language === 'hi' ? hi.landing.estimate.small : 'Interactive example'}</small>
            <h2>
              {language === 'hi' ? hi.landing.estimate.titleA : 'See the'}{' '}
              <em>{language === 'hi' ? hi.landing.estimate.titleEm : 'difference.'}</em>
            </h2>
            <p>
              {language === 'hi'
                ? hi.landing.estimate.copy
                : 'Move the slider to see an example value difference when better matches improve your rate by ₹1.10 a unit, before fees.'}
            </p>
          </div>
          <div>
            <div className="flex justify-between font-semibold text-xl">
              <label htmlFor="units">
                {language === 'hi' ? hi.landing.estimate.unitsLabel : 'Units a month'}
              </label>
              {units.toLocaleString('en-IN')}{' '}
              {language === 'hi' ? hi.landing.estimate.units : 'units'}
            </div>
            <input
              className="w-full my-7 accent-[var(--accent)]"
              type="range"
              id="units"
              min={100}
              max={10000}
              step={100}
              value={units}
              onChange={(e) => amount(+e.target.value)}
            />
            <small>{language === 'hi' ? hi.landing.estimate.difference : 'Example value difference'}</small>
            <h2>₹{Math.round(units * 1.1).toLocaleString('en-IN')}</h2>
            {play}
          </div>
        </section>
        <div className="wrap split info">
          <section id="pricing">
            <small>
              {language === 'hi' ? hi.landing.pricing.small : 'Proposed pricing · no billing today'}
            </small>
            <h2>
              {language === 'hi' ? hi.landing.pricing.titleA : 'Pricing,'}{' '}
              <em>{language === 'hi' ? hi.landing.pricing.titleEm : 'plainly.'}</em>
            </h2>
            <p>
              {language === 'hi'
                ? hi.landing.pricing.copy
                : 'Starter is free, with Growth and Scale for heavier use. A 1.5–3% success fee applies only on measurable value, confirmed with you before any charge.'}
            </p>
            <Signup language={language} />
          </section>
          <section id="faq">
            <small>{language === 'hi' ? hi.landing.faqSmall : 'FAQ'}</small>
            {faq.map(([q, a], i) => (
              <details key={q}>
                <summary>
                  {language === 'hi' ? hi.landing.faq[i][0] : q}
                  <Plus size={19} />
                </summary>
                <p>{language === 'hi' ? hi.landing.faq[i][1] : a}</p>
              </details>
            ))}
          </section>
        </div>
      </main>
      <footer className="end">
        <div className="grid gap-10 md:grid-cols-[2fr_1fr_1fr] w-full">
          <div>
            <Brand />
            <p className="my-5">
              {language === 'hi' ? hi.landing.footer.tagline : 'Any business. Your personal agent team.'}
            </p>
            <a href="/signup" className="btn orange">
              {language === 'hi' ? hi.landing.footer.create : 'Create workspace'}{' '}
              <ArrowUpRight size={17} />
            </a>
          </div>
          <div>
            <small>{language === 'hi' ? hi.landing.footer.product : 'Product'}</small>
            {links.map(([id, label]) => (
              <a key={id} href={'#' + id}>
                {language === 'hi' ? hi.nav[id as keyof typeof hi.nav] : label}
              </a>
            ))}
          </div>
          <div>
            <small>{language === 'hi' ? hi.landing.footer.explore : 'Explore'}</small>
            <a href="/preview">{language === 'hi' ? hi.landing.footer.sample : 'Sample workspace'}</a>
            <a href="#estimate">{language === 'hi' ? hi.landing.footer.valueExample : 'Value example'}</a>
            <a href="/login">{language === 'hi' ? hi.nav.signIn : 'Sign in'}</a>
            <a href="/vyapaarsetu.mp4" download>
              {language === 'hi' ? hi.landing.footer.downloadFilm : 'Download film'}
            </a>
            <a href="/privacy">{language === 'hi' ? hi.landing.footer.privacy : 'Privacy'}</a>
            <a href="/terms">{language === 'hi' ? hi.landing.footer.terms : 'Terms'}</a>
            <a href="/contact">{language === 'hi' ? hi.landing.footer.contact : 'Contact'}</a>
          </div>
        </div>
        <div className="border-t border-current/20 pt-6 mt-16 flex flex-wrap gap-4 justify-between text-sm">
          <span>© VyapaarSetu · TEAM SON</span>
          <span>
            {language === 'hi'
              ? hi.landing.footer.simulations
              : 'Matches and offers are simulations today.'}
          </span>
          <a href="#top">{language === 'hi' ? hi.landing.footer.backTop : 'Back to top ↑'}</a>
        </div>
      </footer>

      {demo && <Demo close={() => show(false)} language={language} />}
    </div>
  )
}

function Showcase({ language = 'en' }: { language?: LanguageCode }) {
  const [i, set] = useState(0)
  const [name, q, a, price, detail] = [
    [
      'Customers',
      'Who could buy from me nearby?',
      'Echo found cafés that need uniforms and shops looking for tailoring partners. Matches are simulated today.',
      '12',
      'Potential customers',
    ],
    [
      'Suppliers',
      'Who can supply cotton fabric?',
      'Moss connected your demand with fabric suppliers on the other side of the bridge, with full costs compared.',
      '5',
      'Supplier matches',
    ],
    [
      'Approval',
      'What needs my yes?',
      'Pico drafted the first message and Tally checked the margin. Nothing sends until you approve.',
      '1',
      'Draft waiting',
    ],
  ][i]
  const id = [4, 3, 5][i]
  return (
    <section id="workspace" className="bg-[#cbded5] text-[#112e29]">
      <div className="wrap">
        <small>{language === 'hi' ? hi.landing.showcase.small : 'Inside the workspace'}</small>
        <h2>
          {language === 'hi' ? hi.landing.showcase.titleA : 'One workspace.'}{' '}
          <em>{language === 'hi' ? hi.landing.showcase.titleEm : 'Both sides.'}</em>
        </h2>
        <div className="grid md:grid-cols-[1fr_3fr] rounded-3xl overflow-hidden shadow-xl bg-[#fafbf7]">
          <div className="flex md:flex-col p-3 gap-1 bg-[#193d36] text-white">
            {['Customers', 'Suppliers', 'Approval'].map((x, j) => (
              <button
                key={x}
                aria-pressed={i === j}
                onClick={() => set(j)}
                className="rounded-xl flex-1 md:flex-none text-left p-3 aria-pressed:bg-white/20 hover:bg-white/10"
              >
                {language === 'hi' ? hi.landing.showcase.tabs[j] : x}
              </button>
            ))}
          </div>
          <div className="p-6 md:p-12">
            <div className="flex justify-between border-b border-black/15 pb-5">
              <b>{language === 'hi' ? hi.landing.showcase.business : 'Garment business'}</b>
              {language === 'hi' ? hi.landing.showcase.sample : 'Sample'}
            </div>
            <div
              key={name}
              className="stage grid sm:grid-cols-[2fr_1fr] gap-6 items-center py-8 min-h-64"
              aria-live="polite"
            >
              <div>
                <div className="ml-auto w-fit bg-[#e6ede6] rounded-2xl px-5 py-3">
                  {language === 'hi' ? hi.landing.showcase.items[i].q : q}
                </div>
                <div className="flex items-center gap-2 mt-4">
                  <div className="w-16">
                    <Mascot index={id} />
                  </div>
                  <b>{agents[id][0]}</b>
                </div>
                {language === 'hi' ? hi.landing.showcase.items[i].a : a}
              </div>
              <div className="rounded-2xl p-6 bg-[#ffe4cd]">
                {language === 'hi' ? hi.landing.showcase.items[i].detail : detail}
                <div className="text-3xl tracking-tight font-semibold">{price}</div>
              </div>
            </div>
            <a href="/preview" className="btn black">
              {language === 'hi' ? hi.landing.showcase.open : 'Open workspace'}{' '}
              <ArrowUpRight size={18} />
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}
