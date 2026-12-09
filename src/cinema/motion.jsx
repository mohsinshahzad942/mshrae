import { Fragment, useEffect, useRef, useState } from 'react'
import { animate as tween, motion, useInView, useMotionValue, useScroll, useSpring, useTransform } from 'motion/react'

const EASE = [0.22, 1, 0.36, 1]

/** Blur-rise into view once (`now` plays it on mount instead). With reduced motion it renders in place. */
export function FadeIn({ as = 'div', children, delay = 0, y = 30, x = 0, duration = 0.9, enabled = true, now = false, ...rest }) {
  const Tag = motion[as] ?? motion.div
  if (!enabled) {
    const Plain = as
    return <Plain {...rest}>{children}</Plain>
  }
  return (
    <Tag
      initial={{ opacity: 0, y, x, filter: 'blur(10px)' }}
      {...{ [now ? 'animate' : 'whileInView']: { opacity: 1, y: 0, x: 0, filter: 'blur(0px)' } }}
      viewport={now ? undefined : { once: true, amount: 0.15 }}
      transition={{ duration, delay, ease: EASE }}
      {...rest}
    >
      {children}
    </Tag>
  )
}

/** Leans toward the pointer within `padding` px and springs back; off for touch and reduced motion. */
export function Magnet({ children, strength = 4, padding = 120, enabled = true, className = '' }) {
  const ref = useRef(null)
  const x = useSpring(useMotionValue(0), { stiffness: 140, damping: 18 })
  const y = useSpring(useMotionValue(0), { stiffness: 140, damping: 18 })
  const rx = useTransform(y, (v) => -v / 3)
  const ry = useTransform(x, (v) => v / 3)

  useEffect(() => {
    if (!enabled || !matchMedia('(pointer: fine)').matches) return
    const move = (e) => {
      const el = ref.current
      if (!el) return
      const r = el.getBoundingClientRect()
      const cx = r.left + r.width / 2
      const cy = r.top + r.height / 2
      const inside =
        e.clientX > r.left - padding && e.clientX < r.right + padding && e.clientY > r.top - padding && e.clientY < r.bottom + padding
      x.set(inside ? (e.clientX - cx) / strength : 0)
      y.set(inside ? (e.clientY - cy) / strength : 0)
    }
    addEventListener('pointermove', move, { passive: true })
    return () => removeEventListener('pointermove', move)
  }, [enabled, padding, strength, x, y])

  return (
    <motion.div ref={ref} className={className} style={enabled ? { x, y, rotateX: rx, rotateY: ry } : undefined}>
      {children}
    </motion.div>
  )
}

function Char({ ch, progress, range }) {
  const opacity = useTransform(progress, range, [0.16, 1])
  return (
    <span className="ch">
      <span className="ghost">{ch}</span>
      <motion.span className="live" style={{ opacity }}>
        {ch}
      </motion.span>
    </span>
  )
}

/** A paragraph that lights up character by character as it scrolls through the viewport. */
export function ScrollChars({ text, className = '', enabled = true }) {
  const ref = useRef(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.85', 'end 0.35'] })
  if (!enabled) return <p className={className}>{text}</p>
  const words = text.split(' ')
  const total = text.length
  // Character offset at which each word starts.
  const starts = words.map((_, wi) => words.slice(0, wi).reduce((n, w) => n + w.length + 1, 0))
  return (
    <p ref={ref} className={`scroll-chars ${className}`} aria-label={text}>
      {words.map((w, wi) => {
        const start = starts[wi]
        return (
          <Fragment key={wi}>
            <span className="w" aria-hidden="true">
              {[...w].map((ch, ci) => {
                const at = (start + ci) / total
                return <Char key={ci} ch={ch} progress={scrollYProgress} range={[at, Math.min(1, at + 0.04)]} />
              })}
            </span>{' '}
          </Fragment>
        )
      })}
    </p>
  )
}

/** Counts up from 0 the first time it is seen. */
export function CountUp({ to, suffix = '', enabled = true }) {
  const ref = useRef(null)
  const seen = useInView(ref, { once: true, amount: 0.6 })
  const [n, setN] = useState(enabled ? 0 : to)
  useEffect(() => {
    if (!enabled || !seen) return
    const c = tween(0, to, { duration: 1.6, ease: EASE, onUpdate: (v) => setN(Math.round(v)) })
    return () => c.stop()
  }, [enabled, seen, to])
  return (
    <span ref={ref}>
      {n}
      {suffix}
    </span>
  )
}
