'use client'

import { useEffect, useRef, useState } from 'react'
import { Mic, Volume2 } from 'lucide-react'

interface VoiceCompanionProps {
  isListening: boolean
  isSpeaking: boolean
  amplitude: number
  state: 'idle' | 'listening' | 'thinking' | 'speaking'
}

export function VoiceCompanion({ isListening, isSpeaking, amplitude, state }: VoiceCompanionProps) {
  const faceRef = useRef<HTMLDivElement>(null)
  type AnimationState = 'idle-static' | 'listening-static' | 'thinking-static' | 'speaking-static'
  const [animationState, setAnimationState] = useState<AnimationState>('idle-static')

  // Update animation state based on props
  useEffect(() => {
    let newState: AnimationState = 'idle-static'
    
    if (state === 'idle') {
      newState = 'idle-static'
    } else if (state === 'listening') {
      newState = isListening ? 'listening-static' : 'idle-static'
    } else if (state === 'thinking') {
      newState = isListening ? 'thinking-static' : 'thinking-static'
    } else if (state === 'speaking') {
      newState = isSpeaking ? 'speaking-static' : 'speaking-static'
    }
    
    setAnimationState(newState)
  }, [state, isListening, isSpeaking])

  // Handle reduce motion preference
  const prefersReducedMotion = typeof window !== 'undefined' && 
    window.matchMedia('(prefers-reduced-motion: reduce)').matches

  // Handle amplitude-based animation for listening/speaking states
  const amplitudeFactor = Math.min(1, Math.max(0.2, amplitude * 2))

  // Base styles
  const baseStyles: React.CSSProperties = {
    width: '64px',
    height: '64px',
    borderRadius: '50%',
    backgroundColor: '#fff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    transition: prefersReducedMotion ? 'none' : 'all 0.3s ease',
  }

  // Reactive styles based on state
  const reactiveStyles: Partial<Record<AnimationState, React.CSSProperties>> = {}

  // Static styles
  const staticStyles: Partial<Record<AnimationState, React.CSSProperties>> = {
    'idle-static': {},
    'listening-static': {},
    'thinking-static': {},
    'speaking-static': {},
  }

  // Icon selection based on state
  let icon: JSX.Element
  if (isListening) {
    icon = <Mic size={28} className="text-primary" />
  } else if (isSpeaking) {
    icon = <Volume2 size={28} className="text-primary" />
  } else {
    // For idle states, use a simple face
    icon = (
      <div className="text-2xl">
        <span className="text-3xl">😊</span>
      </div>
    )
  }

  return (
    <div
      ref={faceRef}
      className={`w-16 h-16 rounded-full border border-primary/30 ${animationState} ${prefersReducedMotion ? 'opacity-70' : ''} ${staticStyles[animationState]} ${reactiveStyles[animationState]}`}
      style={{
        ...baseStyles,
        ...(animationState === 'listening-static' && {
          backgroundColor: `rgba(255, 255, 255, ${0.8 + amplitudeFactor * 0.2})` 
        })
      }}
    >
      {icon}
    </div>
  )
}