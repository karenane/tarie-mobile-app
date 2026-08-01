'use client'

import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

interface Message {
  id: string
  speaker: 'agent' | 'caller'
  text: string
  timestamp: Date
}

interface ProgressiveTranscriptProps {
  text: string
  onComplete?: () => void
  speed?: number
  isRevealing: boolean
}

// Progressive reveal: shows text phrase by phrase
const PHRASE_DELAY = 400 // ms between phrases
const CHAR_SPEED = 30 // chars per second when no phrase delimiter

export function ProgressiveTextReveal({
  text,
  onComplete,
  speed,
  isRevealing,
}: ProgressiveTranscriptProps) {
  const [visibleText, setVisibleText] = useState('')
  const completedRef = useRef(false)

  useEffect(() => {
    if (!isRevealing) return
    if (completedRef.current) return

    completedRef.current = true
    const phrases = splitIntoPhrases(text)
    let currentIndex = 0

    const revealNext = () => {
      if (currentIndex >= phrases.length) {
        setVisibleText(phrases.join(' '))
        onComplete?.()
        return
      }

      const phrase = phrases[currentIndex]
      const newVisible = phrases.slice(0, currentIndex + 1).join(' ')
      setVisibleText(newVisible)
      currentIndex++

      if (currentIndex < phrases.length) {
        setTimeout(revealNext, PHRASE_DELAY)
      } else {
        onComplete?.()
      }
    }

    revealNext()
  }, [text, isRevealing, onComplete])

  return <span>{visibleText}</span>
}

// Split a message into phrases based on punctuation and natural breaks
function splitIntoPhrases(text: string): string[] {
  const sentenceEnd = /[.!?]+/
  const parts: string[] = []

  const sentences = text.split(/(?<=[.!?]+)\s+/)
  sentences.forEach((sentence) => {
    if (sentence.length <= 15) {
      parts.push(sentence)
      return
    }

    // Split longer sentences into chunks at commas or natural pauses
    const chunks = sentence.split(/(?<=[,.])\s+/)
    chunks.forEach((chunk) => parts.push(chunk.trim()))
  })

  return parts.filter((p) => p.length > 0)
}

// Full progressive transcript component that handles messages arriving over time
export function ProgressiveTranscript({
  messages,
  isSpeaking,
  speakingText,
}: {
  messages: Message[]
  isSpeaking: boolean
  speakingText?: string
}) {
  const [revealedMessages, setRevealedMessages] = useState<Message[]>([])
  const [currentPhraseIndex, setCurrentPhraseIndex] = useState(0)
  const [currentRevealedText, setCurrentRevealedText] = useState('')
  const processedMessageIds = useRef<Set<string>>(new Set())

  // Process new messages as they arrive
  useEffect(() => {
    const newMessages = messages.filter((m) => !processedMessageIds.current.has(m.id))

    if (newMessages.length === 0) return

    const processMessage = (msg: Message) => {
      processedMessageIds.current.add(msg.id)

      if (msg.speaker === 'caller') {
        // Caller messages appear instantly
        setRevealedMessages((prev) => [...prev, msg])
      } else {
        // Agent messages reveal progressively
        const phrases = splitIntoPhrases(msg.text)
        let i = 0

        setRevealedMessages((prev) => [...prev, { ...msg, text: '' }])

        const reveal = () => {
          if (i < phrases.length) {
            const newText = phrases.slice(0, i + 1).join(' ')
            setRevealedMessages((prev) => {
              const newMessages = [...prev]
              const lastIndex = newMessages.length - 1
              if (lastIndex >= 0) {
                newMessages[lastIndex] = { ...newMessages[lastIndex], text: newText }
              }
              return newMessages
            })
            i++
            setTimeout(reveal, 500)
          }
        }

        reveal()
      }

      // Process next message after this one is done
      setTimeout(() => {
        const remaining = messages.filter((m) => !processedMessageIds.current.has(m.id))
        if (remaining.length > 0) {
          processMessage(remaining[0])
        }
      }, msg.speaker === 'agent' ? Math.max(300, msg.text.length * 20) : 100)
    }

    processMessage(newMessages[0])
  }, [messages])

  return (
    <AnimatePresence>
      {revealedMessages.map((msg, i) => (
        <motion.div
          key={msg.id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ delay: i * 0.03 }}
          className={`flex ${msg.speaker === 'caller' ? 'justify-end' : 'justify-start'}`}
        >
          <div
            className={`max-w-[85%] px-3.5 py-2.5 rounded-[20px] border border-border/50 ${
              msg.speaker === 'caller' ? 'bg-primary text-primary-foreground' : 'bg-white border-border'
            }`}
          >
            <div className="flex items-center gap-2">
              <p
                className={`text-[10px] font-bold uppercase tracking-wider ${
                  msg.speaker === 'caller' ? 'text-primary-foreground/70' : 'text-muted-foreground'
                }`}
              >
                {msg.speaker === 'caller' ? 'You' : 'Tarié'}
              </p>
              <p
                className={`text-sm mt-1 leading-relaxed ${
                  msg.speaker === 'caller' ? 'text-primary-foreground' : ''
                }`}
              >
                {msg.text}
              </p>
            </div>
          </div>
        </motion.div>
      ))}
    </AnimatePresence>
  )
}
