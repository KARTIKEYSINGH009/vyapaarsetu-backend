'use client'
import Onboarding from './Onboarding'
import { brief, type Business } from '@/lib/business'
import { specialists } from '@/lib/intent'
import type { Thread } from '@/lib/chat-state'
import MediaInput from './MediaInput'
import Snow from './Snow'
import { useState, useRef, useEffect } from 'react'
import { variance, type Order as Item } from '@/lib/procurement'
import Sourcing, { summary, download } from './Sourcing'
import {
  ArrowRight,
  ArrowUp,
  PanelLeft,
  PanelRight,
  Globe,
  Blocks,
  Menu,
  SquarePen,
  Pin,
  MessageCircle,
  ListChecks,
  House,
  ChevronDown,
  Boxes,
  Check,
  ChevronRight,
  Mic,
  Package,
  Plus,
  Search,
  X,
} from 'lucide-react'
import VoiceInput from './VoiceInput'
import Chat, { answer } from './Chat'
import Theme from './Theme'
import { agents } from './agents'
import { offer, money, saving } from './math'
import { Brand } from './Home'
import { request } from './request'
import Mascot from './Mascot'
import LanguageToggle, { useLanguage } from './Language'
import { hi, choiceHi, type LanguageCode } from '@/lib/i18n'
function Voice({
  fill,
  language = 'en',
}: {
  fill: (s: string) => void
  language?: LanguageCode
}) {
  const [listening, set] = useState(false),
    [msg, warn] = useState('')
  const current = useRef<{ abort: () => void } | null>(null)
  useEffect(() => () => current.current?.abort(), [])
  function start() {
    if (listening) {
      current.current?.abort()
      return
    }
    const w = window as Window & { SpeechRecognition?: any; webkitSpeechRecognition?: any }
    const Recognition = w.SpeechRecognition || w.webkitSpeechRecognition
    if (!Recognition)
      return warn(
        language === 'hi'
          ? hi.workspace.voice.unavailable
          : 'Voice input is unavailable in this browser. Type the request instead.',
      )
    const input = new Recognition()
    current.current = input
    input.lang = localStorage.getItem('vs-language') === 'hi' ? 'hi-IN' : 'en-IN'
    input.onresult = (e: { results: { transcript: string }[][] }) =>
      fill(e.results[0][0].transcript.slice(0, 90))
    input.onend = () => set(false)
    input.onerror = () =>
      warn(
        language === 'hi'
          ? hi.workspace.voice.couldNotHear
          : 'Could not hear you. Try again or type the request.',
      )
    warn('')
    set(true)
    try {
      input.start()
    } catch {
      set(false)
      warn(language === 'hi' ? hi.workspace.voice.micUnavailable : 'Microphone not available.')
    }
  }
  return (
    <>
      <button
        type="button"
        className={`absolute bottom-3 right-3 p-1 rounded-full ${listening ? 'bg-red-100 text-red-700' : ''}`}
        aria-label={language === 'hi' ? hi.workspace.voice.dictate : 'Dictate request'}
        onClick={start}
      >
        <Mic size={20} />
      </button>
      <span role="status" className="absolute top-full left-0 text-xs">
        {listening
          ? language === 'hi'
            ? hi.workspace.voice.listening
            : 'Listening for your request…'
          : msg}
      </span>
    </>
  )
}
export default function Board({
  name: accountName,
  initialProfile,
  contact,
  initial,
  remembered,
  notes = '',
  revision = null,
  sample = false,
}: {
  name: string
  initialProfile?: Business
  contact?: string
  initial: Item[]
  remembered?: Thread[]
  notes?: string
  revision?: string | null
  sample?: boolean
}) {
  const [profile, store] = useState(initialProfile),
    [editing, edit] = useState(!sample && !initialProfile)
  const { language, choose: chooseLanguage } = useLanguage()
  const t = hi.workspace
  const tr = (hindi: string, english: string) => (language === 'hi' ? hindi : english)
  const saveLabel = (value: string) =>
    language === 'hi'
      ? ({
          'Private history': t.privateHistory,
          'Saving…': t.saving,
          'Chats saved': t.chatsSaved,
          'Chat changes not saved': t.chatsNotSaved,
        } as Record<string, string>)[value] || value
      : value
  const name = profile?.name || accountName
  useEffect(() => {
    if (sample && new URLSearchParams(location.search).has('onboard')) edit(true)
  }, [sample])
  const [rows, setRows] = useState(initial),
    [query, search] = useState(''),
    [id, open] = useState(''),
    [product, fill] = useState(''),
    [error, warn] = useState(''),
    [busy, set] = useState(false)
  const modal = useRef<HTMLDialogElement>(null)
  const row = rows.find((r) => r.id === id)
  const pending = rows.filter((r) => r.status === 'Review'),
    approved = rows.filter((r) => r.status === 'Approved')
  function show(item: string) {
    warn('')
    fill('')
    open(item)
    modal.current?.showModal()
  }
  async function perform(fn: () => Promise<void>) {
    set(true)
    warn('')
    try {
      await fn()
    } catch (e) {
      warn(
        language === 'hi'
          ? t.replies.tryAgain
          : e instanceof Error
            ? e.message
            : 'Please try again.',
      )
    } finally {
      set(false)
    }
  }
  function decide(status: 'Approved' | 'Declined') {
    if (!row) return
    perform(async () => {
      if (!sample) await request({ action: 'decide', id, status })
      setRows(rows.map((r) => (r.id === id ? { ...r, status } : r)))

      search('')
    })
  }
  const empty = (agent = 2, order = ''): Thread => ({ agent, order, turns: [], pinned: false })
  const [threads, change] = useState(remembered || [empty()]),
    [active, pick] = useState((remembered?.length || 1) - 1),
    [collapsed, collapse] = useState(false),
    [panel, view] = useState(''),
    [text, write] = useState(''),
    [tools, enable] = useState<Record<string, boolean>>({}),
    [uid, identify] = useState(''),
    [url, browse] = useState(''),
    [notice, tell] = useState(''),
    [payment, link] = useState('')
  const [media, attach] = useState<{ label: string; images: string[] } | null>(null)
  const [live, allow] = useState(false)
  const [preferences, remember] = useState(notes)
  const rev = useRef(revision),
    lastSaved = useRef({ threads, preferences })
  const serial = useRef(Promise.resolve())
  const [saveState, saved] = useState('Private history')
  useEffect(() => {
    if (
      sample ||
      busy ||
      (lastSaved.current.threads === threads && lastSaved.current.preferences === preferences)
    )
      return
    const timer = setTimeout(() => {
      saved('Saving…')
      serial.current = serial.current.then(async () => {
        try {
          const result = await request({
            action: 'remember',
            preferences,
            revision: rev.current,
            threads: threads.slice(-40).map((t) => ({ ...t, turns: t.turns.slice(-60) })),
          })
          rev.current = result.revision
          lastSaved.current = { threads, preferences }
          saved('Chats saved')
        } catch (e) {
          saved(e instanceof Error ? e.message : 'Chat changes not saved')
        }
      })
    }, 300)
    return () => clearTimeout(timer)
  }, [threads, busy, sample, preferences])
  const feed = useRef<HTMLDivElement>(null)
  const thread = threads[active],
    agent = thread.agent,
    selected = rows.find((r) => r.id === thread.order),
    context = selected || rows[0] || { quantity: 500, product: 'Cotton fabric supply', paise: 12000 }
  useEffect(() => {
    if (sample) write(new URLSearchParams(location.search).get('brief')?.slice(0, 3500) || '')
    if (innerWidth < 900) collapse(true)
    if (!sample)
      request({ action: 'service', tool: 'status' })
        .then((r) => {
          enable(r.tools)
          identify(r.userId)
        })
        .catch(() =>
          warn(
            language === 'hi'
              ? t.replies.servicesUnavailable
              : 'Services unavailable. Guided mode enabled.',
          ),
        )
  }, [sample])
  useEffect(() => {
    if (feed.current) feed.current.scrollTop = feed.current.scrollHeight
  }, [thread, active, busy])
  function update(patch: Partial<Thread>) {
    change((all) => all.map((t, i) => (i === active ? { ...t, ...patch } : t)))
  }
  function openPanel(p: string) {
    view(p)
    if (innerWidth < 900) collapse(true)
    warn('')
    tell('')
    link('')
  }
  function start(i = 2, order = '') {
    if (busy) return
    attach(null)
    change([...threads, empty(i, order)])
    pick(threads.length)
    openPanel(order ? 'Quote' : '')
    write('')
    search('')
  }
  function local(q: string, specialist: number) {
    const hindi = language === 'hi'
    if (
      profile &&
      /my business|my profile|my target|my margin|my goal|my budget|remember about me|मेरा व्यवसाय|मेरा लक्ष्य|मेरा मुनाफ़ा|मेरा बजट/i.test(q)
    )
      return brief(profile) + '\n' + preferences
    if (/my preferences|remember about me|मेरी पसंद/i.test(q))
      return preferences || tr(t.replies.addPreferences, 'Add business preferences in Account.')
    if (!sample && !/summary|my business|my requests|my matches|सार|मेरी माँगें|मेरे मेल/i.test(q)) {
      const record = selected || rows[0]
      if (!record)
        return tr(
          t.replies.startRequest,
          'Start with New request. Tell the team whether you need customers, suppliers, partners or help with a business task.',
        )
      if (/draft|write|negotiat|discount|lower|email|message|मसौदा|संदेश|ईमेल|छूट|आगे की बात/i.test(q))
        return hindi
          ? t.replies.draft.replace('{product}', record.product) +
              (preferences ? ` ${preferences}` : '')
          : `Draft for review · not sent\nHello, I run a business and I am looking at ${record.product}. Could we discuss fit, price, timing and next steps? ${preferences}`
      if (/quality|risk|checklist|गुणवत्ता|जोखिम|सूची/i.test(q))
        return tr(
          t.replies.checklist,
          'Verify identity and bank details independently, agree quality and timing, and confirm full costs and responsibilities in writing.',
        )
      if (/bridge|connect|both sides|पुल|जोड़|दोनों पक्ष/i.test(q))
        return tr(
          t.replies.bridge,
          'Moss connects supply with demand. Tell us what you offer and what you need, and the team will look for the other side.',
        )
      return hindi
        ? `${record.product} · ${record.quantity} ${t.units} · ${t.statuses[record.status] || record.status}\n${t.replies.budget} ${money(record.paise * record.quantity)}\n${summary(record, language)}`
        : `${record.product} · ${record.quantity} units · ${record.status}\nBudget: ${money(record.paise * record.quantity)}\n${summary(record)}`
    }
    if (/summary|my business|my requests|my matches|सार|मेरी माँगें|मेरे मेल/i.test(q))
      return hindi
        ? t.replies.summary
            .replace('{total}', String(rows.length))
            .replace('{pending}', String(pending.length))
            .replace('{approved}', String(approved.length))
            .replace('{declined}', String(rows.length - pending.length - approved.length))
            .replace(
              '{value}',
              money(approved.reduce((sum, r) => sum + (sample ? saving(r) : variance(r)), 0)),
            )
        : `You have ${rows.length} requests. ${pending.length} await approval, ${approved.length} are approved and ${rows.length - pending.length - approved.length} were declined. Approved value difference ${money(approved.reduce((sum, r) => sum + (sample ? saving(r) : variance(r)), 0))} ${sample ? 'in this simulation' : 'against your stated limits'}.`
    if (/draft|write|message|email|whatsapp|मसौदा|संदेश|ईमेल|व्हाट्सऐप/i.test(q))
      return hindi
        ? t.replies.draftSample.replace('{product}', context.product)
        : `Here’s a draft for ${context.product}:\n\nHello, I run a business and this looks like a good fit. Could we discuss price, timing and the next step? Please list any extra charges separately.\n\nNothing has been sent.`
    if (/checklist|quality|inspect|गुणवत्ता|सूची|जाँच/i.test(q))
      return tr(
          t.replies.checklistSample,
        'Before committing, verify the match, agree quality and timing, and get the full price and responsibilities in writing.',
      )
    if (/profit|margin|मुनाफ़ा|हिसाब/i.test(q))
      return hindi
        ? t.replies.margin.replace('{unit}', money(offer(context)))
        : `Start with your selling price and subtract ${money(offer(context))} per unit, packaging, fees and fulfilment. Divide that profit by your selling price for your margin.`
    return answer(q, specialist, context, language)
  }
  async function send(value: string) {
    const q =
      (value.trim() ||
        (media ? tr(t.prompts.describeAttachment, 'Describe this attachment.') : '')) +
      (media ? `\n${tr(t.prompts.attachment, 'Attachment:')} ` + media.label : '')
    if (!q || busy) return
    const readPage = !!(
      live &&
      tools.chat &&
      tools.browser &&
      /https:\/\//.test(q) &&
      window.confirm(
        tr(
          t.prompts.readPage,
          'Read the first HTTPS link using Obscura and save evidence? Cancel to send the message without browsing.',
        ),
      )
    )
    write('')
    const [routed] = specialists(q, agent)
    const turns = [...thread.turns, { q, a: '' }]
    update({ turns, agent: routed })
    if (innerWidth >= 900 && /compare|saving|quote|freight|cost/i.test(q)) openPanel('Quote')
    set(true)
    warn('')
    attach(null)
    let a = media
      ? tr(
          t.replies.attachmentFailed,
          'The attachment could not be analyzed. Check your vision model connection.',
        )
      : local(q, routed)
    try {
      if (live && tools.chat) {
        const messages = turns
          .slice(-5)
          .flatMap((t) => [
            { role: 'user', content: t.q },
            ...(t.a ? [{ role: 'assistant', content: t.a.slice(0, 4000) }] : []),
          ])
        a = (
          await request({
            action: 'service',
            tool: 'chat',
            messages,
            agent: routed,
            readPage,
            preferences,
            images: media?.images,
            id: selected?.id || rows[0]?.id,
          })
        ).text
      }
    } catch (e) {
      a =
        (language === 'hi'
          ? t.replies.liveUnavailable
          : e instanceof Error
            ? e.message
            : 'Live service unavailable.') +
        `\n${tr(t.replies.guidedResponse, 'Guided response:')}\n` +
        a
    } finally {
      update({ turns: [...thread.turns, { q, a }] })
      set(false)
    }
  }
  const services = [
    ['chat', 'Business chat', 'OpenAI compatible'],
    ['browser', 'Agent browser', 'Obscura open source'],
    ['voice', 'Voice', 'TinyASR first · Whisper fallback'],
    ['whatsapp', 'WhatsApp drafts', 'wa.me · you tap send'],
    ['email', 'Email', 'Brevo send · Gmail read'],
    ['payment', 'Payments', 'Human only'],
  ]
  function run(tool: string) {
    perform(async () => {
      if (tool === 'browser') {
        const url = prompt(tr(t.prompts.obscuraLink, 'HTTPS link for Obscura to research'))
        if (
          !url ||
          !confirm(
            tr(
          t.prompts.obscuraApprove,
              'Approve read-only Obscura research and evidence saving?',
            ),
          )
        )
          return
        const r = await request({ action: 'service', tool, url, task: 'Research suppliers, customers and evidence for this business.', confirm: true })
        tell(r.text || tr(t.prompts.evidenceSaved, 'Evidence saved for approval.'))
        return
      }
      if (tool === 'email') {
        const to = prompt(tr(t.prompts.recipientEmail, 'Recipient email')),
          subject = prompt(tr(t.prompts.emailSubject, 'Email subject')),
          body = prompt(tr(t.prompts.emailMessage, 'Email message'))
        if (!to || !subject || !body) return
        const draft = await request({ action: 'service', tool: 'emailDraft', to, subject, body })
        if (
          !confirm(tr(t.prompts.emailApprove, 'Draft saved. Approve and send this email now?'))
        )
          return tell(draft.text)
        const sent = await request({ action: 'service', tool: 'emailSend', draftId: draft.draftId, confirm: true })
        return tell(sent.text)
      }
      if (tool === 'whatsapp') {
        const phone = prompt(tr(t.prompts.whatsappNumber, 'WhatsApp number with country code')),
          body = prompt(tr(t.prompts.messageDraft, 'Message draft'))
        if (!phone || !body) return
        const r = await request({ action: 'service', tool: 'whatsappDraft', phone, body })
        tell(r.text)
        link(r.url || '')
        return
      }
      tell(
        tr(
          t.prompts.voiceHint,
          'Use the microphone for TinyASR/browser voice. Whisper is fallback for approved recordings.',
        ),
      )
    })
  }
  const items = [
    ['Chat', House],
    ['Requests', Boxes],
    ['Approvals', ListChecks],
    ['Browser', Globe],
    ['Services', Blocks],
  ] as const
  if (editing)
    return (
      <Onboarding
        initial={profile}
        name={name}
        email={contact || ''}
        sample={sample}
        close={() => edit(false)}
        done={(b) => {
          store(b)
          edit(false)
          view('')
        }}
      />
    )
  return (
    <main className={`studio ${collapsed ? 'fold' : ''} ${panel ? 'split-open' : ''}`}>
      <div className="rail">
        <button
          title={tr(t.toggleSidebar, 'Toggle sidebar')}
          onClick={() => {
            if (panel && innerWidth <= 1130) view('')
            collapse(!collapsed)
          }}
        >
          <PanelLeft />
        </button>
        {items.map(([label, Icon]) => (
          <button
            key={label}
            title={language === 'hi' ? t.panels[label] : label}
            aria-label={language === 'hi' ? t.panels[label] : label}
            aria-pressed={label === (panel || 'Chat')}
            onClick={() => openPanel(label === 'Chat' ? '' : label)}
          >
            <Icon />
          </button>
        ))}
        <div className="mt-auto">
          <Theme dashboard language={language} />
        </div>
        <button
          title={tr(t.account, 'Account')}
          className="avatar"
          onClick={() => openPanel('Account')}
        >
          {name[0].toUpperCase()}
        </button>
      </div>
      <aside className="library">
        <div className="flex items-center justify-between mb-6">
          <Brand />
          <LanguageToggle language={language} choose={chooseLanguage} />
          <button
            className="lg:hidden"
            title={tr(t.hideSidebar, 'Hide sidebar')}
            onClick={() => collapse(true)}
          >
            <X size={18} />
          </button>
        </div>
        <button onClick={() => start()}>
          <SquarePen />
          {tr(t.newChat, 'New chat')}
        </button>
        <button onClick={() => show('new')}>
          <Plus />
          {tr(t.newRequest, 'New request')}
        </button>
        <button onClick={() => openPanel('Team')}>
          <span className="w-8 -mx-1">
            <Mascot index={agent} />
          </span>
          {agents[agent][0]}
          <ChevronRight className="ml-auto" />
        </button>
        <label className="searchbox">
          <Search />
          <input
            value={query}
            onChange={(e) => search(e.target.value)}
            placeholder={tr(t.searchSession, 'Search this session')}
          />
        </label>
        {[true, false].map((pinned) => (
          <div key={String(pinned)}>
            <small>{pinned ? tr(t.pinned, 'Pinned') : tr(t.recentChats, 'Recent chats')}</small>
            {threads.map((t, i) => {
              const title =
                t.turns[0]?.q ||
                rows.find((r) => r.id === t.order)?.product ||
                agents[t.agent][0] + (language === 'hi' ? ` ${hi.workspace.chatSuffix}` : ' chat')
              return t.pinned === pinned && title.toLowerCase().includes(query.toLowerCase()) ? (
                <button
                  key={i}
                  disabled={busy}
                  aria-pressed={active === i}
                  onClick={() => {
                    attach(null)
                    pick(i)
                    openPanel('')
                    write('')
                  }}
                >
                  <MessageCircle />
                  <span className="truncate">{title}</span>
                </button>
              ) : null
            })}
            {pinned && !threads.some((t) => t.pinned) && (
              <div className="text-xs opacity-60 px-3">
                    {tr(t.pinHint, 'Pin a chat to keep it here.')}
                  </div>
            )}
          </div>
        ))}
        <small>{tr(t.businessRequests, 'Business requests')}</small>
        {rows
          .filter((r) => r.product.toLowerCase().includes(query.toLowerCase()))
          .map((r) => (
            <button disabled={busy} key={r.id} onClick={() => start(agent, r.id)}>
              <Package />
              <span className="truncate">{r.product}</span>
            </button>
          ))}
        <div className="mt-auto pt-8 text-xs text-[var(--muted)]">
          {sample ? tr(t.sampleWorkspace, 'Sample workspace') : tr(t.privateWorkspace, 'Private workspace')}{' '}
          · {sample ? tr(t.temporaryChats, 'Temporary chats') : saveLabel(saveState)}
        </div>
      </aside>
      <section className="talk">
        <div className="bar">
          <button
            className="mobile-menu"
            onClick={() => collapse(!collapsed)}
            title={tr(t.menu, 'Menu')}
          >
            <Menu />
          </button>
          <button className="flex items-center gap-2" onClick={() => openPanel('Team')}>
            <span className="w-10">
              <Mascot index={agent} />
            </span>
            <b>{agents[agent][0]}</b>
            <ChevronDown size={16} />
          </button>
          <div className="ml-auto flex gap-4">
            <button
              title={tr(t.pinChat, 'Pin chat')}
              aria-pressed={thread.pinned}
              onClick={() => update({ pinned: !thread.pinned })}
            >
              <Pin fill={thread.pinned ? 'currentColor' : 'none'} />
            </button>
            <button title={tr(t.businessRequests, 'Business requests')} onClick={() => openPanel('Requests')}>
              <ListChecks />
            </button>
            <button
              title={tr(t.toggleWorkView, 'Toggle work view')}
              onClick={() => openPanel(panel ? '' : 'Browser')}
            >
              <PanelRight />
            </button>
          </div>
        </div>
        <div ref={feed} className="transcript" role="log">
          {!thread.turns.length ? (
            <div className="welcome">
              <div className="w-40 mx-auto">
                <Mascot index={agent} />
              </div>
              <h1>
                {selected
                  ? selected.product
                  : language === 'hi'
                    ? `${t.greeting} ${name.split(' ')[0]}, ${t.greetingAsk}`
                    : `Hi ${name.split(' ')[0]}, what’s on your list?`}
              </h1>
              <p>
                {selected
                  ? language === 'hi'
                    ? `${selected.quantity} ${t.units} ${t.selectedUnits}`
                    : `Let’s look at your ${selected.quantity} units together.`
                  : profile && agent === 2
                    ? language === 'hi'
                      ? `${profile.business} ${t.focusFor} ${choiceHi(profile.priority)}`
                      : `For ${profile.business}, let’s focus on ${profile.priority.toLowerCase()} across customers, suppliers and partners.`
                    : language === 'hi'
                      ? hi.landing.agentBios[agent]
                      : agents[agent][2]}
              </p>
              <div className="flex flex-wrap justify-center gap-2 mt-6">
                {(language === 'hi'
                  ? t.chips
                  : [
                      ['Find customers', 'Find suppliers', 'Draft a message'],
                      ['Draft a message', 'Follow up', 'Find partners'],
                      ['Find customers', 'Find suppliers', 'Do a business task'],
                      ['How does the bridge work?', 'Connect both sides', 'Find partners'],
                      ['Check hidden costs', 'Quality checklist', 'Compare matches'],
                      ['Check the maths', 'Check margin', 'Compare matches'],
                    ]
                )[agent].map((q) => (
                  <button key={q} className="chip" onClick={() => send(q)}>
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            thread.turns.map(({ q, a }, i) => (
              <div key={i} className="exchange">
                <div>{q}</div>
                <div>{a || tr(t.thinking, 'Thinking…')}</div>
              </div>
            ))
          )}
        </div>
        <div className="compose-zone">
          <div className="text-xs text-center mb-2 text-[var(--muted)]">
            {live && tools.chat
              ? tr(t.aiChat, 'AI chat')
              : sample
                ? tr(t.guidedDemo, 'Guided demo')
                : tr(t.guidedMode, 'Guided mode')}{' '}
            · {selected || (!sample && rows.length) ? tr(t.request, 'Request') : tr(t.example, 'Example')}:{' '}
            <button className="font-semibold text-[var(--accent)]" onClick={() => openPanel('Quote')}>
              {context.product}
            </button>{' '}
            {sample ? `· ${tr(t.simulatedMatches, 'Simulated matches')}` : `· ${tr(t.businessRecords, 'Business records')}`}
          </div>
          {error && (
            <div role="alert" className="text-sm text-red-600">
              {error}
            </div>
          )}
          <form
            className="composer"
            onSubmit={(e) => {
              e.preventDefault()
              send(text)
            }}
          >
            <Snow />
            {media && (
              <button type="button" onClick={() => attach(null)} className="chip mb-2">
                {media.label} ×
              </button>
            )}
            <textarea
              placeholder={
              language === 'hi'
                ? `${agents[agent][0]} ${t.messageAgent}`
                : `Message ${agents[agent][0]}…`
            }
              value={text}
              maxLength={3500}
              onChange={(e) => write(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault()
                  send(text)
                }
              }}
            />
            <div className="flex gap-4 items-center">
              <button
                type="button"
                title={tr(t.newBusinessRequest, 'New business request')}
                onClick={() => show('new')}
              >
                <Plus />
              </button>
              <button
                type="button"
                className="mr-auto text-sm"
                onClick={() => openPanel('Services')}
              >
                {tr(t.tools, 'Tools')}
              </button>
              <MediaInput
                enabled={live && !!tools.chat}
                attach={attach}
                warn={warn}
                fill={write}
                voice={!!tools.voice}
                language={language}
              />
              <VoiceInput fill={write} warn={warn} live={tools.voice} language={language} />
              <button
                className="send"
                aria-label={tr(t.send, 'Send')}
                disabled={(!text.trim() && !media) || busy}
              >
                <ArrowUp />
              </button>
            </div>
          </form>
        </div>
      </section>
      {panel && (
        <section className="work">
          <div className="bar">
            <strong>
              {panel === 'Browser'
                ? tr(t.agentBrowser, 'Agent browser · Obscura')
                : language === 'hi'
                  ? t.panels[panel] || panel
                  : panel}
            </strong>
            <button
              className="ml-auto"
              aria-label={tr(t.closeWorkView, 'Close work view')}
              onClick={() => openPanel('')}
            >
              <X />
            </button>
          </div>
          <div className="work-body">
            {panel === 'Team' &&
              agents.map(([label, job], i) => (
                <button
                  className="entry"
                  disabled={busy}
                  key={label}
                  onClick={() => start(i, thread.order)}
                >
                  <span className="w-20">
                    <Mascot index={i} />
                  </span>
                  <span>
                    <b>{label}</b>
                    <br />
                    {language === 'hi' ? hi.landing.agentJobs[i] : job}
                  </span>
                </button>
              ))}
            {panel === 'Account' && (
              <>
                <h3>{name}</h3>
                {profile && (
                  <div className="my-4 text-sm">
                    <b>{profile.business}</b>
                    <div>{brief(profile)}</div>
                  </div>
                )}
                <button className="chip my-4" disabled={busy} onClick={() => edit(true)}>
                  {profile
                    ? tr(t.editProfile, 'Edit business profile')
                    : tr(t.tryOnboarding, 'Try business onboarding')}
                </button>
                <p>
                  {sample
                    ? tr(
                        t.demoTemporary,
                        'This demo is temporary. Sign up to save your business workspace.',
                      )
                    : tr(t.privateNote, 'Requests and decisions are private to your account.')}
                </p>
                {sample ? (
                  <a className="btn black mt-5" href="/signup">
                    {tr(t.signUp, 'Sign up')}
                  </a>
                ) : (
                  <button
                    className="chip mt-5"
                    onClick={() =>
                      perform(async () => {
                        await request({ action: 'logout' })
                        if ((await (await fetch('/workspace')).json()).google) {
                          const { signOut } = await import('next-auth/react')
                          await signOut({ redirect: false })
                        }
                        location.replace('/')
                      })
                    }
                  >
                    {tr(t.logOut, 'Log out')}
                  </button>
                )}
                <label className="field my-5">
                  {tr(t.preferences, 'Business preferences')}
                  <textarea
                    className="border rounded-xl p-3 w-full"
                    value={preferences}
                    maxLength={1000}
                    onChange={(e) => remember(e.target.value)}
                    placeholder={tr(
                      t.preferencesPlaceholder,
                      'City, customers, suppliers, terms, priorities…',
                    )}
                  />
                </label>
                <div className="text-sm">
                  {tr(
                    t.sharedNote,
                    'Shared with the model when you use AI chat. Avoid sensitive details.',
                  )}{' '}
                  {sample ? tr(t.temporaryChats, 'Temporary demo') : saveLabel(saveState)}
                </div>
                <button
                  className="chip mt-4"
                  onClick={() =>
                    download(
                      'workspace.json',
                      JSON.stringify(
                        { name, profile, preferences, requests: rows, threads },
                        null,
                        2,
                      ),
                    )
                  }
                >
                  {tr(t.exportWorkspace, 'Export workspace')}
                </button>
                <a className="block mt-6 font-semibold text-[var(--accent)]" href="/">
                  {tr(t.backHome, 'Back to home')}
                </a>
              </>
            )}
            {['Approvals', 'Requests'].includes(panel) && (
              <>
                <button className="btn black mb-5" onClick={() => show('new')}>
                  {tr(t.newRequest, 'New request')} <Plus size={16} />
                </button>
                <p>
                  {pending.length} {tr(t.awaitingReview, 'awaiting review')} ·{' '}
                  {money(approved.reduce((sum, r) => sum + (sample ? saving(r) : variance(r)), 0))}{' '}
                  {sample
                    ? tr(t.simulatedValueDifference, 'simulated value difference')
                    : tr(t.belowApprovedLimits, 'below approved limits')}
                </p>
                {(panel === 'Approvals' ? pending : rows).map((r) => (
                  <button
                    key={r.id}
                    disabled={busy}
                    className="entry"
                    onClick={() => start(agent, r.id)}
                  >
                    <Package />
                    <span>
                      <b>{r.product}</b>
                      <br />
                      {language === 'hi'
                        ? t.statuses[r.status] || r.status
                        : r.status === 'Approved'
                          ? r.ledger?.events.at(-1)?.label || r.status
                          : r.status}{' '}
                      · {r.quantity} {tr(t.units, 'units')}
                    </span>
                    <ChevronRight className="ml-auto" />
                  </button>
                ))}
              </>
            )}
            {panel === 'Browser' && (
              <>
                {url ? (
                  <>
                    <iframe
                      className="w-full h-[65dvh] rounded-xl"
                      title={tr(t.evidenceView, 'Obscura evidence view')}
                      referrerPolicy="no-referrer"
                      sandbox="allow-scripts allow-same-origin allow-forms"
                      src={url}
                    />
                    <button className="chip" onClick={() => browse('')}>
                      {tr(t.dismissLive, 'Dismiss live view')}
                    </button>
                  </>
                ) : (
                  <div className="welcome">
                    <div className="mini-browser">
                      <Globe size={54} />
                    </div>
                    <h3>{tr(t.whereWork, 'Where should we work?')}</h3>
                    <p>
                      {tools.browser
                        ? tr(
                            t.obscuraReady,
                            'Give Obscura an HTTPS link. It researches read-only and saves evidence for your approval.',
                          )
                        : tr(
                            t.obscuraNotConnected,
                            'Obscura is not connected yet. Host it and add its endpoint; no fake browsing.',
                          )}
                    </p>
                    {tools.browser && (
                      <button
                        disabled={busy}
                        className="btn black mt-6"
                        onClick={() =>
                          perform(async () =>
                            run('browser'),
                          )
                        }
                      >
                        {tr(t.researchObscura, 'Research with Obscura')}
                      </button>
                    )}
                    <button className="chip mt-5" onClick={() => openPanel('Quote')}>
                      {tr(t.openMatches, 'Open matches')}
                    </button>
                  </div>
                )}
              </>
            )}
            {panel === 'Services' && (
              <>
                <p>{tr(t.connections, 'Workspace connections')}</p>
                <div className="text-sm my-3">
                  {tr(
                    t.connectionsNote,
                    'TinyASR voice stays on this device first. Whisper, Obscura and email run only after your approval. WhatsApp drafts open wa.me for you to send from your own number.',
                  )}
                </div>
                {tools.chat && (
                  <label className="flex gap-3 py-4">
                    <input
                      type="checkbox"
                      checked={live}
                      onChange={(e) => {
                        allow(e.target.checked)
                        attach(null)
                      }}
                    />
                    {tr(
                      t.enableAi,
                      'Enable AI for this tab, including sharing your business brief, preferences, attached frames and the displayed request’s matches.',
                    )}
                  </label>
                )}
                <p>
                  {tr(
                    t.dailyLimit,
                    'Connected tools share a daily limit of 100 requests per account, resetting at midnight UTC. Failed calls may count.',
                  )}
                </p>
                {services.map(([key, title, provider], serviceIndex) => (
                  <div key={key} className="entry">
                    <span>
                      <b>{language === 'hi' ? t.services[serviceIndex][0] : title}</b>
                      <br />
                      {language === 'hi' ? t.services[serviceIndex][1] : provider}
                    </span>
                    <span className="ml-auto text-xs">
                      {key === 'whatsapp'
                        ? tr(t.draftReady, 'Draft ready')
                        : tools[key]
                          ? tr(t.connected, 'Connected')
                          : tr(t.notConnected, 'Not connected')}
                    </span>
                    {['browser', 'email', 'whatsapp'].includes(key) && (
                      <button className="chip" disabled={busy} onClick={() => run(key)}>
                        {tr(t.use, 'Use')}
                      </button>
                    )}
                  </div>
                ))}
                {uid && (
                  <div className="mt-4 text-sm break-all">
                    {tr(t.accountId, 'Account ID:')} {uid}
                  </div>
                )}
              </>
            )}
            {panel === 'Quote' && (
              <>
                {!sample ? (
                  <>
                    <small>{tr(t.partnerReplies, 'Partner replies')}</small>
                    <h3>{(selected || rows[0])?.product || tr(t.newRequest, 'New request')}</h3>
                    <p className="whitespace-pre-line my-6">
                      {selected || rows[0]
                        ? summary(selected || rows[0], language)
                        : tr(t.addRequest, 'Add a request and ask the team to find matches.')}
                    </p>
                  </>
                ) : (
                  <>
                    <small>{tr(t.simulatedComparison, 'Simulated comparison')}</small>
                    <h3 className="mt-4">{context.product}</h3>
                    <p>
                      {context.quantity} {tr(t.units, 'units')} · {money(context.paise)}{' '}
                      {tr(t.maxEach, 'maximum each')}
                    </p>
                    {[
                      [tr(t.closestMatch, 'Closest match'), offer(context)],
                      [tr(t.localPartner, 'Local partner'), Math.round(context.paise * 0.98)],
                      [tr(t.blockedMatch, 'Blocked match'), Math.round((context.paise * 154) / 150)],
                    ].map(([label, price]) => (
                      <div className="entry" key={label}>
                        {label}
                        <b className="ml-auto">{money(Number(price))}</b>
                      </div>
                    ))}
                    <div className="my-6 font-semibold text-2xl">
                      {money(saving(context))} {tr(t.valueDifference, 'value difference')}
                    </div>
                  </>
                )}
                <button
                  className="btn black"
                  onClick={() => show(selected?.id || rows[0]?.id || 'new')}
                >
                  {selected || rows.length
                    ? sample
                      ? tr(t.reviewRequest, 'Review request')
                      : tr(t.matchesTracking, 'Matches and tracking')
                    : tr(t.newRequest, 'New request')}
                </button>
                {selected && (
                  <div className="grid gap-3 mt-6">
                    {services.slice(3).map(([key, label], offset) => (
                      <button
                        className="chip"
                        disabled={
                          busy ||
                          !tools[key] ||
                          (key === 'payment' && selected.status !== 'Approved')
                        }
                        key={key}
                        onClick={() => run(key)}
                      >
                        {language === 'hi' ? t.services[offset + 3][0] : label}
                        {!tools[key]
                          ? ` · ${tr(t.notConnected, 'Not connected')}`
                          : key === 'payment' && selected.status !== 'Approved'
                            ? ` · ${tr(t.approvalNeeded, 'Approval needed')}`
                            : ''}
                      </button>
                    ))}
                    {payment && (
                      <a href={payment} target="_blank" rel="noreferrer">
                        Open test link
                      </a>
                    )}
                  </div>
                )}
              </>
            )}
            {notice && <p role="status">{notice}</p>}
            {error && <p role="alert">{error}</p>}
          </div>
        </section>
      )}
      <dialog
        ref={modal}
        onCancel={(e) => {
          if (busy) e.preventDefault()
        }}
        onClose={() => open('')}
        aria-label={tr(t.newBusinessRequest, 'Business request')}
      >
        <div className="p-6 sm:p-9">
          <div className="flex justify-between mb-6 items-center">
            <small>
              {sample
                ? tr(t.simulatedMatches, 'Simulated matches')
                : tr(t.request, 'Business request')}
            </small>
            <button
              disabled={busy}
              onClick={() => modal.current?.close()}
              aria-label={tr(t.close, 'Close')}
            >
              <X />
            </button>
          </div>
          {id === 'new' && (
            <form
              className="space-y-6"
              onSubmit={(e) => {
                e.preventDefault()
                const data = new FormData(e.currentTarget)
                const item = {
                  product: product.trim(),
                  quantity: Number(data.get('quantity')),
                  paise: Math.round(Number(data.get('price')) * 100),
                }
                if (!item.product)
                    return warn(tr(t.enterRequest, 'Enter a business request.'))
                perform(async () => {
                  const next = sample
                    ? crypto.randomUUID()
                    : (await request({ action: 'buy', ...item })).id
                  setRows([{ ...item, id: next, status: 'Review' }, ...rows])
                  change([...threads, empty(agent, next)])
                  pick(threads.length)
                  openPanel('Quote')
                  search('')
                  open(next)
                })
              }}
            >
              <h3>{tr(t.newRequest, 'New request')}</h3>
              <label className="field relative">
                {tr(t.whatFind, 'What should the team find or do?')}
                <input
                  className="pr-12!"
                  value={product}
                  onChange={(e) => fill(e.target.value)}
                  maxLength={90}
                  required
                  placeholder={tr(t.whatFindPlaceholder, 'Customers for my bakery')}
                />
                <Voice fill={fill} language={language} />
              </label>
              <div className="grid grid-cols-2 gap-4 pt-5">
                <label className="field">
                  {tr(t.quantityTarget, 'Quantity or target')}
                  <input
                    name="quantity"
                    min={1}
                    max={1000000}
                    type="number"
                    required
                    placeholder="25"
                  />
                </label>
                <label className="field">
                  {tr(t.budgetEach, 'Budget or value ₹ each')}
                  <input
                    name="price"
                    type="number"
                    step="0.01"
                    min="1"
                    max="1000000"
                    required
                    placeholder="450.00"
                  />
                </label>
              </div>
              <button className="btn orange w-full" disabled={busy}>
                {busy
                  ? tr(t.saving, 'Saving…')
                  : sample
                    ? tr(t.findMatches, 'Find matches')
                    : tr(t.createRequest, 'Create request')}{' '}
                <ArrowRight size={18} />
              </button>
            </form>
          )}
          {row && (
            <>
              <h3 className="break-words">{row.product}</h3>
              <p>
                {row.quantity} {tr(t.targetBudget, 'target')} · {money(row.paise)}{' '}
                {language === 'hi' ? '' : 'budget or value each'}
              </p>
              {!sample ? (
                <Sourcing
                  row={row}
                  busy={busy}
                  language={language}
                  save={(data) =>
                    perform(async () => {
                      const result = await request({
                        ...data,
                        id: row.id,
                        version: row.ledger?.events.length || 0,
                      })
                      setRows((all) =>
                        all.map((item) =>
                          item.id === row.id
                            ? { ...item, status: result.status, ledger: result.ledger }
                            : item,
                        ),
                      )
                    })
                  }
                />
              ) : (
                <>
                  {' '}
                  <div className="bg-white p-5 rounded-2xl my-5 space-y-4">
                    {[
                      [
                        tr(t.blockedMatch, 'Blocked match'),
                        Math.round((row.paise * 154) / 150),
                        tr(t.blockedNote, 'Over limit after hidden costs'),
                      ],
                      [
                        tr(t.localPartner, 'Local partner'),
                        Math.round(row.paise * 0.98),
                        tr(t.standardMatch, 'Standard match'),
                      ],
                      [
                        tr(t.closestMatch, 'Closest match'),
                        offer(row),
                        tr(t.bestFit, 'Best fit · full costs checked'),
                      ],
                    ].map(([label, price, note]) => (
                      <div className="flex justify-between gap-2" key={label}>
                        <div>
                          <b>{label}</b>
                          <div className="text-sm text-stone-500">{note}</div>
                        </div>
                        <strong>{money(Number(price))}</strong>
                      </div>
                    ))}
                  </div>
                  <div className="flex justify-between font-semibold text-xl">
                    {tr(t.closestTotal, 'Closest match total')}{' '}
                    <span>{money(offer(row) * row.quantity)}</span>
                  </div>
                  <div className="text-emerald-800 font-medium mt-2">
                    {tr(t.valueDifference, 'Value difference')}: {money(saving(row))}
                  </div>
                  <p className="!text-sm my-4">
                    {tr(
                      t.exampleMatchesNote,
                      'Example matches use fixed rates. Nobody will be contacted and no payment will be made.',
                    )}
                  </p>
                  <div className="mb-5">
                    <Chat key={row.id} index={2} item={row} language={language} />
                  </div>
                  {row.status === 'Review' ? (
                    <div className="flex gap-3">
                      <button
                        disabled={busy}
                        className="btn outlineBtn flex-1"
                        onClick={() => decide('Declined')}
                      >
                        {tr(t.decline, 'Decline')}
                      </button>
                      <button
                        disabled={busy}
                        className="btn black flex-1"
                        onClick={() => decide('Approved')}
                      >
                        {tr(t.approve, 'Approve')} <Check size={18} />
                      </button>
                    </div>
                  ) : (
                    <button className="btn black w-full" onClick={() => modal.current?.close()}>
                      {language === 'hi' ? t.statuses[row.status] || row.status : row.status} ·{' '}
                      {tr(t.done, 'Done')}
                    </button>
                  )}
                </>
              )}{' '}
            </>
          )}
          {error && (
            <div role="alert" className="text-red-700 mt-3">
              {error}
            </div>
          )}
        </div>
      </dialog>
    </main>
  )
}
