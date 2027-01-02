'use client'
import { Play, X, Download } from 'lucide-react'
import { useRef } from 'react'
import { hi, type LanguageCode } from '@/lib/i18n'
export default function Film({ language = 'en' }: { language?: LanguageCode }) {
  const modal = useRef<HTMLDialogElement>(null),
    movie = useRef<HTMLVideoElement>(null)
  return (
    <>
      <button
        className="btn outlineBtn"
        onClick={() => {
          modal.current?.showModal()
          movie.current?.play().catch(() => {})
        }}
      >
        <Play size={16} fill="currentColor" />
        {language === 'hi' ? hi.hero.watchFilm : 'Watch film'} <span className="text-sm opacity-60">1:12</span>
      </button>
      <dialog
        className="film"
        ref={modal}
        aria-label={language === 'hi' ? hi.hero.filmLabel : 'VyapaarSetu launch film'}
        onClose={() => movie.current?.pause()}
        onClick={(e) => {
          if (e.target === modal.current) modal.current.close()
        }}
      >
        <div className="flex justify-between items-center p-5">
          <strong>{language === 'hi' ? hi.hero.filmTitle : 'VyapaarSetu · The film'}</strong>
          <div className="flex gap-5">
            <a href="/vyapaarsetu.mp4?v=3" download aria-label={language === 'hi' ? hi.hero.downloadFilm : 'Download film'}>
              <Download size={20} />
            </a>
            <button onClick={() => modal.current?.close()} aria-label={language === 'hi' ? hi.hero.closeFilm : 'Close film'}>
              <X size={22} />
            </button>
          </div>
        </div>
        <video
          ref={movie}
          src="/vyapaarsetu.mp4?v=3"
          className="aspect-video w-full max-h-[75dvh]"
          playsInline
          controls
          preload="none"
          aria-label={
            language === 'hi'
              ? hi.hero.filmLabel
              : 'VyapaarSetu launch film. Narrated in English.'
          }
        />
      </dialog>
    </>
  )
}
