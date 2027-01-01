'use client'
import gsap from 'gsap'
import { agents } from './agents'
import Chat from './Chat'
import Theme from './Theme'
import Film from './Film'
import Mascot from './Mascot'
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
    title: 'Tell us what you need',
    copy: 'Start with a voice note. Kito turns the details into a brief for the whole team.',
    rows: [
      ['Food-grade jars', '1,000'],
      ['Maximum per jar', '₹15.00'],
      ['Your budget', '₹15,000'],
    ],
  },
  {
    agent: 4,
    title: 'Compare real costs',
    copy: 'The team finds suppliers and negotiates in parallel. Aster catches hidden freight that puts one offer over budget.',
    rows: [
      ['Shree Packaging', '₹14.45'],
      ['Missing freight', '+ ₹0.95'],
      ['Blocked by Guard', '₹15.40'],
    ],
  },
  {
    agent: 3,
    title: 'Buy together, pay less',
    copy: 'Four other founders need the same jars. Pooling combines demand for a better rate, with separate invoices and deliveries.',
    rows: [
      ['Your order', '1,000 jars'],
      ['Four other founders', '4,000 jars'],
      ['Pooled volume', '5,000 jars'],
    ],
  },
  {
    agent: 5,
    title: 'You have the final say',
    copy: 'PackPro offers ₹13.90 a jar, including freight and GST. Review the savings and decide. Nothing goes ahead without your approval.',
    rows: [
      ['1,000 jars × ₹13.90', '₹13,900'],
      ['Your budget', '₹15,000'],
      ['You save', '₹1,100'],
    ],
  },
]
const faq = [
  [
    'How do I use my own supplier quotes?',
    'Sign in, create a buying request and download the RFQ. Send it to suppliers yourself. Enter each reply with freight and tax, approve a quote within budget, then download the purchase order draft. You record dispatch and receipt manually.',
  ],
  [
    'What is saved or shared?',
    'Signed-in workspaces save requests, quotes, milestones, preferences and recent chats (up to 40 conversations with 60 turns each). Export these from Account. AI is optional: enabling it shares recent context and attachments with the configured provider. Review Tools before sharing confidential information.',
  ],
  [
    'Can I place a real order today?',
    'Not yet. The demo uses simulated suppliers and example orders. You can explore the full buying process without placing an order or paying anything.',
  ],
  [
    'What do other founders see?',
    'Your requests stay in your account. Pooling is illustrated in the demo only.',
  ],
  [
    'Can the agents spend my money?',
    'No. Approvals record your decision. You send the order and pay the supplier separately.',
  ],
  [
    'How are savings calculated?',
    'We subtract the final cost per unit, including freight and GST, from your maximum price and multiply by your quantity. At ₹13.90 instead of ₹15 for 1,000 jars, that’s ₹1,100.',
  ],
  [
    'Which languages are supported?',
    'VyapaarSetu currently works in English. Hindi support is planned.',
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
function Signup() {
  return (
    <a className="btn black" href={`${site}/signup`}>
      Get started <ArrowUpRight size={19} />
    </a>
  )
}
function Header() {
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
            {label}
          </a>
        ))}
        <a className="mobile" href={active ? '/dashboard' : '/login'}>
          {active ? 'Dashboard' : 'Sign in'}
        </a>
      </nav>
      <div className="flex items-center gap-4">
        <Theme />
        {active ? (
          <a href="/dashboard" className="btn black">
            Dashboard <ArrowUpRight size={18} />
          </a>
        ) : (
          <>
            <a className="login" href={active ? '/dashboard' : '/login'}>
              {active ? 'Dashboard' : 'Sign in'}
            </a>
            <Signup />
          </>
        )}
        <button
          aria-label="Toggle navigation"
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
function Quote({ step }: { step: number }) {
  const { agent, rows } = steps[step]
  return (
    <div key={step} className="quote">
      <div className="flex items-center gap-4 mb-6">
        <span className="w-24 shrink-0">
          <Mascot index={agent} />
        </span>
        <div>
          <strong>{agents[agent][0]}</strong>
          <small>Example order · 0{step + 1} / 04</small>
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
function Demo({ close }: { close: () => void }) {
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
      aria-label="Interactive order demo"
    >
      <div className="demo">
        <div className="flex justify-between items-center">
          <small>Simulated supplier demo</small>
          <button aria-label="Close demo" onClick={close}>
            <X />
          </button>
        </div>
        <div aria-live="polite">
          <h3>{result || steps[step].title}</h3>
          <p>
            {result
              ? 'This was a simulation. No order was placed and no payment was made.'
              : steps[step].copy}
          </p>
        </div>
        {!result && (
          <>
            <Quote step={step} />
            <div className="mt-5">
              <Chat index={steps[step].agent} key={step} example />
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
                Replay
              </button>
              <Signup />
            </>
          ) : (
            <>
              {step > 0 && (
                <button aria-label="Previous step" onClick={() => set(step - 1)}>
                  <ArrowLeft />
                </button>
              )}
              {step < 3 ? (
                <button className="btn black ml-auto" onClick={() => set(step + 1)}>
                  {['Find suppliers', 'Pool orders', 'Review deal'][step]} <ArrowRight size={18} />
                </button>
              ) : (
                <>
                  <button className="ml-auto" onClick={() => finish('Deal declined')}>
                    Decline
                  </button>
                  <button className="btn black" onClick={() => finish('Approved · ₹1,100 saved')}>
                    Approve <Check size={18} />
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
      Try the demo
    </button>
  )
  return (
    <div id="top">
      <div className="splash" aria-hidden="true" inert>
        <Brand />
      </div>
      <div className="dawn">
        <Header />
        <section className="hero">
          <div className="intro">
            <h1>
              Small orders.
              <br />
              Big buying
              <br />
              <em>power.</em>
            </h1>
            <p>
              Turn supplier quotes into a buying decision. Compare delivered costs, draft enquiries
              and track orders in one workspace.
            </p>
            <div className="actions">
              <a className="btn orange" href="/preview">
                Try the workspace <ArrowUpRight size={18} />
              </a>
              <Film />
            </div>
          </div>
        </section>
      </div>
      <main>
        <section id="how" className="dark">
          <div className="wrap split">
            <div>
              <small>How it works · simulated example</small>
              <h2>
                One request.
                <br />
                One <em>better deal.</em>
              </h2>
              {steps.map(({ title, copy }, i) => (
                <div className="step" key={title}>
                  <button aria-expanded={step === i} onClick={() => setStep(i)}>
                    <span>0{i + 1}</span>
                    {title}
                    <ArrowRight size={21} />
                  </button>
                  {step === i && <p>{copy}</p>}
                </div>
              ))}
            </div>
            <div className="flex flex-col items-center gap-8">
              <Quote step={step} />
              {play}
            </div>
          </div>
        </section>
        <section id="agents" className="wrap text-center">
          <small>Meet the agents</small>
          <h2>
            Six specialists. <em>One team.</em>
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
            <h3>{agents[selected][1]}</h3>
            <p>{agents[selected][2]}</p>
            <div className="mt-6">
              <Chat index={selected} />
            </div>
          </div>
        </section>
        <Showcase />
        <section className="wrap">
          <small>Buying briefs</small>
          <h2>
            What do you <em>make?</em>
          </h2>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              ['Coffee', 'Compare 500 valve bags with and without custom printing.'],
              ['Skincare', 'Check if the pump and cap are included in my bottle quote.'],
              ['Apparel', 'Draft a request for 2,000 woven labels with a sample first.'],
            ].map(([title, q]) => (
              <a
                key={title}
                href={'/preview?brief=' + encodeURIComponent(q)}
                className="border-t border-current/30 pt-6 group"
              >
                <h3 className="flex justify-between">
                  {title}
                  <ArrowUpRight className="group-hover:translate-x-1 transition" />
                </h3>
                <p>{q}</p>
              </a>
            ))}
          </div>
        </section>
        <section className="dark">
          <div className="wrap split">
            <h2>
              Before you <em>approve.</em>
            </h2>
            <div>
              {[
                'Check freight and GST against your unit limit.',
                'Request a sample and confirm delivery dates.',
                'Review the final total. Demo approvals never place orders.',
              ].map((x) => (
                <div key={x} className="flex gap-4 py-5 border-b border-white/25 text-lg">
                  <Check className="shrink-0 text-orange-400" />
                  {x}
                </div>
              ))}
            </div>
          </div>
        </section>
        <section className="wrap split" id="estimate">
          <div>
            <small>Interactive example</small>
            <h2>
              See the <em>difference.</em>
            </h2>
            <p>
              Move the slider to compare a ₹15 budget with a simulated ₹13.90 pooled rate per jar,
              before fees.
            </p>
          </div>
          <div>
            <div className="flex justify-between font-semibold text-xl">
              <label htmlFor="jars">Order size</label>
              {units.toLocaleString('en-IN')} jars
            </div>
            <input
              className="w-full my-7 accent-[var(--accent)]"
              type="range"
              id="jars"
              min={100}
              max={10000}
              step={100}
              value={units}
              onChange={(e) => amount(+e.target.value)}
            />
            <small>Estimated savings</small>
            <h2>₹{Math.round(units * 1.1).toLocaleString('en-IN')}</h2>
            {play}
          </div>
        </section>
        <div className="wrap split info">
          <section id="pricing">
            <small>Proposed pricing · no billing today</small>
            <h2>
              Pricing, <em>plainly.</em>
            </h2>
            <p>
              A subscription for your six agents, plus a 1.5–3% success fee only on orders where we
              save you money. We’ll confirm your rate before any charge.
            </p>
            <Signup />
          </section>
          <section id="faq">
            <small>FAQ</small>
            {faq.map(([q, a]) => (
              <details key={q}>
                <summary>
                  {q}
                  <Plus size={19} />
                </summary>
                <p>{a}</p>
              </details>
            ))}
          </section>
        </div>
      </main>
      <footer className="end">
        <div className="grid gap-10 md:grid-cols-[2fr_1fr_1fr] w-full">
          <div>
            <Brand />
            <p className="my-5">Your business. Your buying team.</p>
            <a href="/signup" className="btn orange">
              Create workspace <ArrowUpRight size={17} />
            </a>
          </div>
          <div>
            <small>Product</small>
            {links.map(([id, label]) => (
              <a key={id} href={'#' + id}>
                {label}
              </a>
            ))}
          </div>
          <div>
            <small>Explore</small>
            <a href="/preview">Sample workspace</a>
            <a href="#estimate">Savings calculator</a>
            <a href="/login">Sign in</a>
            <a href="/vyapaarsetu.mp4" download>
              Download film
            </a>
          </div>
        </div>
        <div className="border-t border-current/20 pt-6 mt-16 flex flex-wrap gap-4 justify-between text-sm">
          <span>© VyapaarSetu · TEAM SON</span>
          <span>Supplier offers are simulations.</span>
          <a href="#top">Back to top ↑</a>
        </div>
      </footer>

      {demo && <Demo close={() => show(false)} />}
    </div>
  )
}

function Showcase() {
  const [i, set] = useState(0)
  const [name, q, a, price, detail] = [
    [
      'Freight',
      'Is ₹14.45 really the best offer?',
      'Delivery adds ₹950. That puts this quote ₹400 over your limit.',
      '₹15,400',
      'Over budget',
    ],
    [
      'Pooling',
      'What if we pool five orders?',
      'At 5,000 jars, the sample rate drops to ₹13.90 delivered. Your share stays at 1,000 jars.',
      '₹13,900',
      'Delivered',
    ],
    [
      'Savings',
      'How much would I save?',
      'Against your ₹15,000 ceiling, that leaves ₹1,100 before fees.',
      '₹1,100',
      'Under budget',
    ],
  ][i]
  const id = [4, 3, 5][i]
  return (
    <section id="workspace" className="bg-[#cbded5] text-[#112e29]">
      <div className="wrap">
        <small>Inside the workspace</small>
        <h2>
          One order. <em>Three questions.</em>
        </h2>
        <div className="grid md:grid-cols-[1fr_3fr] rounded-3xl overflow-hidden shadow-xl bg-[#fafbf7]">
          <div className="flex md:flex-col p-3 gap-1 bg-[#193d36] text-white">
            {['Freight', 'Pooling', 'Savings'].map((x, j) => (
              <button
                key={x}
                aria-pressed={i === j}
                onClick={() => set(j)}
                className="rounded-xl flex-1 md:flex-none text-left p-3 aria-pressed:bg-white/20 hover:bg-white/10"
              >
                {x}
              </button>
            ))}
          </div>
          <div className="p-6 md:p-12">
            <div className="flex justify-between border-b border-black/15 pb-5">
              <b>1,000 food-grade jars</b>Sample
            </div>
            <div
              key={name}
              className="stage grid sm:grid-cols-[2fr_1fr] gap-6 items-center py-8 min-h-64"
              aria-live="polite"
            >
              <div>
                <div className="ml-auto w-fit bg-[#e6ede6] rounded-2xl px-5 py-3">{q}</div>
                <div className="flex items-center gap-2 mt-4">
                  <div className="w-16">
                    <Mascot index={id} />
                  </div>
                  <b>{agents[id][0]}</b>
                </div>
                {a}
              </div>
              <div className="rounded-2xl p-6 bg-[#ffe4cd]">
                {detail}
                <div className="text-3xl tracking-tight font-semibold">{price}</div>
              </div>
            </div>
            <a href="/preview" className="btn black">
              Open workspace <ArrowUpRight size={18} />
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}
