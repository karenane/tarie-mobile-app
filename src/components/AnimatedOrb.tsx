'use client'

import { useEffect, useMemo } from 'react'
import { motion, useAnimation } from 'framer-motion'

type OrbState = 'idle' | 'listening' | 'thinking' | 'speaking' | 'error' | 'consent'

interface AnimatedOrbProps {
  state: OrbState
  amplitude?: number
  errorMessage?: string
}

const FOREST_GREEN = '#1A3A2A'
const GOLD = '#C9A84C'

const BAR_COUNT = 9

/**
 * AnimatedOrb: 4-state visual indicator for voice call status.
 * - Idle:   slow breathing pulse (3s), forest-green core, soft gold rim
 * - Listening: gold-dominant, orb scales, ring of 9 vertical bars driven by real mic amplitude
 * - Thinking: thin gold ring rotates once (~1.5s), never static
 * - Speaking: forest-green dominant, pulses to TTS amplitude with sine fallback
 */
export function AnimatedOrb({ state, amplitude = 0 }: AnimatedOrbProps) {
  const controls = useAnimation()

  // Idle animation: slow 3s breathing pulse with gold rim
  useEffect(() => {
    if (state === 'idle') {
      controls.start({
        scale: [1, 1.05, 1],
        boxShadow: [
          `0 0 20px 4px ${GOLD}40`,
          `0 0 30px 6px ${GOLD}60`,
          `0 0 20px 4px ${GOLD}40`,
        ],
        transition: { duration: 3, repeat: Infinity, ease: 'easeInOut' },
      })
    }
  }, [state, controls])

  // Listening animation: gold-dominant, scale pulses, bars driven by amplitude
  useEffect(() => {
    if (state === 'listening') {
      const scale = 1 + amplitude * 0.15
      controls.start({
        scale: [1, 1.1, 1, scale, 1],
        boxShadow: `0 0 30px 8px ${GOLD}80`,
        transition: {
          duration: 1,
          repeat: Infinity,
          ease: 'easeInOut',
        },
      })
    }
  }, [state, amplitude, controls])

  // Thinking animation: thin gold ring rotates once, 1.5s, never static
  useEffect(() => {
    if (state === 'thinking') {
      controls.start({
        rotate: [0, 180, 360],
        boxShadow: `0 0 20px 4px ${GOLD}60`,
        transition: { duration: 1.5, ease: 'linear' },
      })
    }
  }, [state, controls])

  // Speaking animation: forest-green dominant, pulses to amplitude
  useEffect(() => {
    if (state === 'speaking') {
      const pulseIntensity = 0.3 + amplitude * 0.5
      const scaleTarget = 1 + pulseIntensity * 0.12
      controls.start({
        scale: [1, scaleTarget, 1],
        boxShadow: `0 0 25px 6px ${FOREST_GREEN}60`,
        transition: {
          duration: 1.2,
          repeat: Infinity,
          ease: 'easeInOut',
          times: [0, 0.3, 0.6, 1],
        },
      })
    }
  }, [state, amplitude, controls])

  // Error animation: slow red pulse, never stops
  useEffect(() => {
    if (state === 'error') {
      controls.start({
        scale: [1, 1.02, 1],
        boxShadow: [
          `0 0 20px 4px #ef444460`,
          `0 0 30px 6px #ef444480`,
          `0 0 20px 4px #ef444460`,
        ],
        transition: { duration: 2, repeat: Infinity, ease: 'easeInOut' },
      })
    }
  }, [state, controls])

  // Consent state animation: slow gold pulse, paused
  useEffect(() => {
    if (state === 'consent') {
      controls.start({
        scale: [1, 1.03, 1],
        boxShadow: [
          `0 0 20px 4px ${GOLD}30`,
          `0 0 30px 6px ${GOLD}50`,
          `0 0 20px 4px ${GOLD}30`,
        ],
        transition: { duration: 3, repeat: Infinity, ease: 'easeInOut' },
      })
    }
  }, [state, controls])

  // Generate bar height multipliers based on amplitude for listening state
  const barHeights = useMemo(() => {
    if (state !== 'listening') return []
    const heights = []
    const amp = Math.max(0.1, amplitude)
    for (let i = 0; i < BAR_COUNT; i++) {
      // Stagger bar heights - amplitude drives the overall level
      heights.push(12 + Math.random() * 16 + amp * 12)
    }
    return heights
  }, [state, amplitude])

  // Orb background color based on state
  const orbBgColor =
    state === 'listening'
      ? GOLD
      : state === 'speaking'
        ? FOREST_GREEN
        : state === 'error'
          ? '#7f1d1d'
          : state === 'consent'
            ? `${GOLD}20`
            : 'rgba(26, 58, 42, 0.15)'

  // Border color based on state
  const orbBorderColor =
    state === 'listening'
      ? GOLD
      : state === 'speaking'
        ? FOREST_GREEN
        : state === 'error'
          ? '#ef4444'
          : state === 'consent'
            ? GOLD
            : FOREST_GREEN

  // Core circle color based on state
  const coreColor =
    state === 'listening'
      ? FOREST_GREEN
      : FOREST_GREEN

  // Core opacity - listening shows more transparent core
  const coreOpacity = state === 'listening' ? 0.3 : 0.5

  return (
    <div className="flex flex-col items-center justify-center gap-4 my-6">
      <motion.div
        className="relative flex items-center justify-center rounded-full"
        style={{
          width: 72,
          height: 72,
          backgroundColor: orbBgColor,
          borderColor: orbBorderColor,
          borderWidth: 2,
        }}
        animate={controls}
      >
        {/* Core inner circle */}
        <motion.div
          className="rounded-full"
          style={{
            width: 36,
            height: 36,
            backgroundColor: coreColor,
            opacity: coreOpacity,
          }}
        />

        {/* Thinking ring - thin rotating ring, always animating */}
        {state === 'thinking' && (
          <motion.div
            className="absolute rounded-full"
            style={{
              width: 64,
              height: 64,
              border: '2px solid transparent',
              borderTopColor: GOLD,
            }}
            animate={{ rotate: 360 }}
            transition={{ duration: 1.5, ease: 'linear' }}
          />
        )}

        {/* Listening bars - ring of vertical bars around the orb */}
        {state === 'listening' && (
          <ListeningBars heights={barHeights} amplitude={amplitude} />
        )}
      </motion.div>

      {/* State label under the orb */}
      <motion.p
        className="text-sm font-medium text-foreground"
        key={state}
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -4 }}
      >
        {state === 'idle' && 'Ready to listen'}
        {state === 'listening' && 'Listening...'}
        {state === 'thinking' && 'Tarié is thinking...'}
        {state === 'speaking' && 'Tarié is speaking...'}
        {state === 'error' && (errorMessage ?? 'Something went wrong')}
        {state === 'consent' && 'Waiting for consent'}
      </motion.p>
    </div>
  )
}

interface ListeningBarsProps {
  heights: number[]
  amplitude: number
}

function ListeningBars({ heights, amplitude }: ListeningBarsProps) {
  return (
    <motion.div
      className="absolute -inset-10 flex items-end justify-center gap-[2px]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
    >
      {heights.map((baseHeight, i) => (
        <motion.div
          key={i}
          className="w-0.5 rounded-full"
          style={{
            backgroundColor: GOLD,
            height: Math.max(8, baseHeight),
          }}
          animate={{
            height: [
              Math.max(8, baseHeight - 4),
              baseHeight,
              Math.max(8, baseHeight - 4),
            ],
            opacity: [0.6, 1, 0.6],
          }}
          transition={{
            duration: 0.8 + (i % 3) * 0.2,
            repeat: Infinity,
            ease: 'easeInOut',
            delay: (i % BAR_COUNT) * 0.05,
          }}
        />
      ))}
    </motion.div>
  )
}
