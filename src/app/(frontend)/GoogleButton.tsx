'use client'
import { useEffect, useState } from 'react'
export default function GoogleButton() {
  const [ready, enable] = useState<boolean | null>(null)
  useEffect(() => {
    fetch('/workspace')
      .then((r) => r.json())
      .then((r) => enable(r.google === true))
      .catch(() => enable(false))
  }, [])
  if (ready === false) {
    return (
      <>
        <button type="button" className="btn outlineBtn w-full" disabled aria-disabled="true">
          <b>G</b> Continue with Google
        </button>
        <div role="status" className="text-sm">
          Google sign-in is not set up yet. Use email below.
        </div>
      </>
    )
  }
  return (
    <>
      <a
        className="btn outlineBtn w-full"
        href="/api/auth/google"
        aria-disabled={ready === null}
        onClick={(e) => { if (ready === null) e.preventDefault() }}
      >
        <b>G</b> Continue with Google
      </a>
      <div className="text-sm">
        By continuing with Google you agree to the Terms and Privacy Policy.
      </div>
    </>
  )
}
