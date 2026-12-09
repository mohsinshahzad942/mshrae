import { lazy, Suspense, useEffect } from 'react'
import { QuickDock } from '../components/QuickDock'
import { useReducedMotion } from '../hooks/useReducedMotion'
import { useSmoothScroll } from '../lib/useSmoothScroll'
import { CineAbout, CineContact, CineExpertise, CineHero, CineJourney, CineMarquee, CineNav } from '../cinema/sections'
import '../cinema/cine.css'

// three.js is large, so the 3D layer loads in its own chunk after the page has painted.
const Scene3D = lazy(() => import('../cinema/Scene3D').then((m) => ({ default: m.Scene3D })))

// Open the letterbox once per visit, not every time someone comes back from /apply.
let opened = false

export default function Home() {
  const reduced = useReducedMotion()
  const animate = !reduced
  const playIntro = animate && !opened
  useSmoothScroll(animate)

  // The cinematic theme (dark page, its own fonts) applies only while this page is shown,
  // so the /apply and /admin pages keep their existing look.
  useEffect(() => {
    document.documentElement.classList.add('cine')
    opened = true
    return () => document.documentElement.classList.remove('cine')
  }, [])

  return (
    <div className="cine-root">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Suspense fallback={null}>
        <Scene3D animate={animate} />
      </Suspense>
      <div className="cine-vignette" aria-hidden="true" />
      <div className="cine-grain" aria-hidden="true" />
      {playIntro && (
        <div className="cine-letterbox" aria-hidden="true">
          <i />
          <i />
        </div>
      )}
      <CineNav animate={animate} />
      <main id="main">
        <CineHero animate={animate} />
        <CineMarquee animate={animate} />
        <CineAbout animate={animate} />
        <CineExpertise animate={animate} />
        <CineJourney animate={animate} />
        <CineContact animate={animate} />
      </main>
      <QuickDock animate={animate} />
    </div>
  )
}
