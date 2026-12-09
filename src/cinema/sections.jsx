import { lazy, Suspense, useCallback, useRef, useState } from 'react'
import { motion, useScroll, useTransform } from 'motion/react'
import { Link } from 'react-router'
import photo from '../assets/photo.jpg'
import { about, contact, education, highlights, marquee, navLinks, profile, skills, timeline } from '../data/site'
import { CopyButton } from '../components/CopyButton'
import { MobileMenu } from '../components/MobileMenu'
import { CountUp, FadeIn, ScrollChars } from './motion'

const tel = profile.phone.replace(/\s/g, '')

// The 3D portrait shares three.js with the background scene, so it loads in that chunk after first paint.
const Portrait3D = lazy(() => import('./Portrait3D').then((m) => ({ default: m.Portrait3D })))

export function CineNav({ animate }) {
  return (
    <FadeIn as="nav" className="c-nav" aria-label="Main" y={-20} delay={0.9} enabled={animate}>
      <a className="c-logo" href="#top" aria-label={`${profile.name}, back to top`}>
        <i aria-hidden="true" />
        {profile.logo}
      </a>
      <ul>
        {navLinks.map(({ id, label }) => (
          <li key={id}>
            <a href={`#${id}`}>{label}</a>
          </li>
        ))}
      </ul>
      <Link className="c-nav-apply" to="/apply">
        Apply for a job
      </Link>
      <MobileMenu animate={animate} />
    </FadeIn>
  )
}

export function ContactButton({ href = '#contact', children = 'Contact me', ...rest }) {
  return (
    <a className="c-cta" href={href} {...rest}>
      <span>{children}</span>
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M7 17 17 7M8 7h9v9" />
      </svg>
    </a>
  )
}

export function CineHero({ animate }) {
  const ref = useRef(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  const nameScale = useTransform(scrollYProgress, [0, 1], [1, 1.18])
  const nameOpacity = useTransform(scrollYProgress, [0, 0.8], [1, 0])
  const portraitY = useTransform(scrollYProgress, [0, 1], [0, -90])
  const portraitScale = useTransform(scrollYProgress, [0, 1], [1, 0.92])
  const still = !animate
  const [solid, setSolid] = useState(false)
  const onReady = useCallback(() => setSolid(true), [])

  return (
    <header className="c-hero" id="top" ref={ref}>
      <div className="c-crop" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </div>
      <FadeIn className="c-hud c-hud-l" delay={1.1} y={0} enabled={animate}>
        <span className="rec" aria-hidden="true" /> Scene 01 · {profile.shortLocation}
      </FadeIn>
      <FadeIn className="c-hud c-hud-r" delay={1.15} y={0} enabled={animate}>
        HR · Payroll · Compliance
      </FadeIn>

      <motion.h1 className="c-name" style={still ? undefined : { scale: nameScale, opacity: nameOpacity }}>
        <span className="sr-only">{profile.name}</span>
        <span className="row" aria-hidden="true">
          {[...profile.first].map((c, i) => (
            <FadeIn as="span" key={i} className="letter" delay={0.35 + i * 0.06} y={120} duration={1.1} now enabled={animate}>
              {c}
            </FadeIn>
          ))}
        </span>
        <span className="row hollow" aria-hidden="true">
          {[...profile.last].map((c, i) => (
            <FadeIn as="span" key={i} className="letter" delay={0.55 + i * 0.06} y={120} duration={1.1} now enabled={animate}>
              {c}
            </FadeIn>
          ))}
        </span>
      </motion.h1>

      <motion.div className="c-portrait" style={still ? undefined : { y: portraitY, scale: portraitScale }}>
        <FadeIn delay={0.8} y={60} duration={1.3} enabled={animate}>
          <div className={`c-portrait-magnet${solid ? ' is-3d' : ''}`}>
            <img src={photo} alt={`Portrait of ${profile.name}`} width="720" height="720" fetchPriority="high" />
            <span className="glint" aria-hidden="true" />
            {animate && (
              <Suspense fallback={null}>
                <Portrait3D src={photo} onReady={onReady} />
              </Suspense>
            )}
          </div>
          {animate && (
            <span className={`c-turn${solid ? ' on' : ''}`} aria-hidden="true">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M3 12a9 9 0 0 1 15.5-6.2M21 12a9 9 0 0 1-15.5 6.2M18.5 2v4h-4M5.5 22v-4h4" />
              </svg>
              Drag to turn
            </span>
          )}
        </FadeIn>
      </motion.div>

      <div className="c-hero-bar">
        <FadeIn className="c-pitch" delay={1} y={20} enabled={animate}>
          <span className="c-role">{profile.roles[0]}</span>
          {profile.pitch}
        </FadeIn>
        <FadeIn className="c-hero-cta" delay={1.15} y={20} enabled={animate}>
          <ContactButton>Get in touch</ContactButton>
          <a className="c-ghost" href={profile.linkedin} target="_blank" rel="noopener noreferrer">
            LinkedIn ↗
          </a>
        </FadeIn>
      </div>
      <div className="c-scrollcue" aria-hidden="true">
        <span />
        Scroll
      </div>
    </header>
  )
}

/** Two rows of giant words that slide in opposite directions as the page scrolls. */
export function CineMarquee({ animate }) {
  const ref = useRef(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const a = useTransform(scrollYProgress, [0, 1], ['0%', '-28%'])
  const b = useTransform(scrollYProgress, [0, 1], ['-28%', '0%'])
  const rowA = [...marquee, ...marquee]
  const rowB = [...skills.slice(0, 8), ...skills.slice(0, 8)]
  return (
    <section className="c-marquee" ref={ref} aria-label="Areas of work">
      <motion.div className="row" style={animate ? { x: a } : undefined}>
        {rowA.map((w, i) => (
          <span key={i} className={i % 2 ? 'o' : ''}>
            {w}
          </span>
        ))}
      </motion.div>
      <motion.div className="row small" style={animate ? { x: b } : undefined}>
        {rowB.map((w, i) => (
          <span key={i}>{w}</span>
        ))}
      </motion.div>
    </section>
  )
}

function SceneLabel({ n, children }) {
  return (
    <span className="c-scene">
      <b>Scene {n}</b> {children}
    </span>
  )
}

export function CineAbout({ animate }) {
  return (
    <section className="c-about" id="about">
      <FadeIn enabled={animate}>
        <SceneLabel n="02">About</SceneLabel>
      </FadeIn>
      <FadeIn as="h2" className="c-title" y={50} enabled={animate}>
        About me
      </FadeIn>
      <ScrollChars className="c-about-text" text={about.paragraphs.join(' ')} enabled={animate} />
      <dl className="c-stats">
        {about.stats.map((s, i) => (
          <FadeIn key={s.label} className="c-stat" delay={i * 0.1} enabled={animate}>
            <dt>{s.label}</dt>
            <dd>{s.count != null ? <CountUp to={s.count} suffix={s.suffix} enabled={animate} /> : s.value}</dd>
          </FadeIn>
        ))}
      </dl>
    </section>
  )
}

export function CineExpertise({ animate }) {
  return (
    <section className="c-expertise" id="highlights">
      <div className="inner">
        <FadeIn enabled={animate}>
          <SceneLabel n="03">Core expertise</SceneLabel>
        </FadeIn>
        <FadeIn as="h2" className="c-title dark" y={50} enabled={animate}>
          Expertise
        </FadeIn>
        <ol className="c-list">
          {highlights.map((h, i) => (
            <FadeIn as="li" key={h.title} delay={(i % 2) * 0.08} enabled={animate}>
              <span className="num">{String(i + 1).padStart(2, '0')}</span>
              <div>
                <h3>{h.title}</h3>
                <p>{h.text}</p>
              </div>
            </FadeIn>
          ))}
        </ol>
      </div>
    </section>
  )
}

function StackCard({ i, total, progress, animate, children }) {
  const target = 1 - (total - 1 - i) * 0.04
  const scale = useTransform(progress, [i / total, 1], [1, target])
  return (
    <div className="c-card-slot" style={{ top: `calc(11vh + ${i * 30}px)` }}>
      <motion.article className="c-card" style={animate ? { scale } : undefined}>
        {children}
      </motion.article>
    </div>
  )
}

export function CineJourney({ animate }) {
  const ref = useRef(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  const [job, study] = timeline
  const cards = [
    <>
      <header>
        <span className="num">01</span>
        <div>
          <span className="tag">{job.when}</span>
          <h3>{job.title}</h3>
          <p className="org">{job.org}</p>
        </div>
        <span className="pill live">Current role</span>
      </header>
      <p className="lead">{job.summary}</p>
      <ul className="duties">
        {job.duties.map((d) => (
          <li key={d}>{d}</li>
        ))}
      </ul>
    </>,
    <>
      <header>
        <span className="num">02</span>
        <div>
          <span className="tag">{study.when}</span>
          <h3>{study.title}</h3>
          <p className="org">{study.org}</p>
        </div>
        <span className="pill">Education</span>
      </header>
      <p className="lead">{study.summary}</p>
      <div className="facts">
        <div>
          <span>Degree</span>
          {education.degree}
        </div>
        <div>
          <span>Languages</span>
          {education.languages}
        </div>
      </div>
    </>,
    <>
      <header>
        <span className="num">03</span>
        <div>
          <span className="tag">Toolkit</span>
          <h3>Skills in practice</h3>
          <p className="org">What a working week covers</p>
        </div>
        <span className="pill">{skills.length} skills</span>
      </header>
      <ul className="chips">
        {skills.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ul>
    </>,
  ]
  return (
    <section className="c-journey" id="experience">
      <FadeIn enabled={animate}>
        <SceneLabel n="04">Career path</SceneLabel>
      </FadeIn>
      <FadeIn as="h2" className="c-title" y={50} enabled={animate}>
        Experience
      </FadeIn>
      <div className="c-stack" ref={ref}>
        {cards.map((c, i) => (
          <StackCard key={i} i={i} total={cards.length} progress={scrollYProgress} animate={animate}>
            {c}
          </StackCard>
        ))}
      </div>
    </section>
  )
}

export function CineContact({ animate }) {
  const emailRef = useRef(null)
  const phoneRef = useRef(null)
  return (
    <section className="c-contact" id="contact">
      <FadeIn enabled={animate}>
        <SceneLabel n="05">Final scene</SceneLabel>
      </FadeIn>
      <FadeIn as="h2" className="c-title huge" y={60} enabled={animate}>
        Let’s talk
      </FadeIn>
      <FadeIn as="p" className="c-contact-intro" delay={0.1} enabled={animate}>
        {contact.intro}
      </FadeIn>
      <FadeIn className="c-lines" delay={0.15} enabled={animate}>
        <div>
          <span>Email</span>
          <span className="v" ref={emailRef}>
            <a href={`mailto:${profile.email}`}>{profile.email}</a>
          </span>
          <CopyButton value={profile.email} targetRef={emailRef} label="email" />
        </div>
        <div>
          <span>Phone</span>
          <span className="v" ref={phoneRef}>
            <a href={`tel:${tel}`}>{profile.phone}</a>
          </span>
          <CopyButton value={profile.phone} targetRef={phoneRef} label="phone number" />
        </div>
        <div>
          <span>LinkedIn</span>
          <span className="v">
            <a href={profile.linkedin} target="_blank" rel="noopener noreferrer">
              {profile.linkedinLabel}
            </a>
          </span>
        </div>
        <div>
          <span>WhatsApp</span>
          <span className="v">
            <a href={profile.whatsapp} target="_blank" rel="noopener noreferrer">
              Chat on WhatsApp ↗
            </a>
          </span>
        </div>
      </FadeIn>
      <FadeIn className="c-contact-cta" delay={0.2} enabled={animate}>
        <ContactButton href={profile.linkedin} target="_blank" rel="noopener noreferrer">
          Message me on LinkedIn
        </ContactButton>
        <Link className="c-ghost" to="/apply">
          Apply for a job
        </Link>
      </FadeIn>
      <footer className="c-foot">
        <span>
          © {new Date().getFullYear()} {profile.name}
        </span>
        <span>{profile.location}</span>
      </footer>
    </section>
  )
}
