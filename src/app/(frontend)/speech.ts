// Voice language is independent of the English-only interface. Hindi and
// other TinyASR regional packs remain available; browser dictation follows
// the user's browser locale so Hindi speech still uses hi-IN recognition.
export function speechLanguage() {
  if (typeof navigator === 'undefined') return 'en-IN'
  const languages = navigator.languages?.length ? navigator.languages : [navigator.language]
  return languages.some((language) => language.toLowerCase().startsWith('hi'))
    ? 'hi-IN'
    : 'en-IN'
}
