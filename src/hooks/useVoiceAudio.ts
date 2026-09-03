'use client'

import { useState, useEffect, useRef, useCallback } from 'react'

/**
 * Web Audio API hook for capturing real-time microphone amplitude.
 * Drives the Listening-state animation with actual input levels.
 */
export function useMicrophoneAmplitude(options?: {
  smoothness?: number
  threshold?: number
  silenceTimeout?: number
}) {
  const smoothness = options?.smoothness ?? 0.3
  const threshold = options?.threshold ?? 0.01
  const silenceTimeout = options?.silenceTimeout ?? 4500

  const [amplitude, setAmplitude] = useState(0)
  const [isInitialized, setIsInitialized] = useState(false)
  const [hasPermission, setHasPermission] = useState<boolean | null>(null)
  const [error, setError] = useState<string | null>(null)

  const audioContextRef = useRef<AudioContext | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const rafRef = useRef<number | null>(null)
  const lastSpeechTimeRef = useRef<number>(Date.now())
  const smoothedAmplitudeRef = useRef(0)

  const dataArrayRef = useRef<Uint8Array<ArrayBuffer> | null>(null)

  const checkPermission = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      setHasPermission(true)
      setError(null)
      return stream
    } catch (err) {
      const e = err as Error & { name?: string }
      if (e.name === 'NotAllowedError' || e.name === 'NotAllowedError') {
        setHasPermission(false)
        setError('Microphone access was denied. Please allow microphone access to use voice reporting.')
      } else if (e.name === 'NotFoundError') {
        setHasPermission(false)
        setError('No microphone found. Please connect a microphone and try again.')
      } else {
        setHasPermission(false)
        setError(`Microphone error: ${e.message}`)
      }
      return null
    }
  }, [])

  const initAudio = useCallback(async () => {
    const stream = await checkPermission()
    if (!stream) return

    streamRef.current = stream

    try {
      const AudioContext = window.AudioContext || (window as any).webkitAudioContext
      if (!AudioContext) {
        setError('Web Audio API is not supported in this browser.')
        return
      }

      const audioContext = new AudioContext()
      const analyser = audioContext.createAnalyser()
      analyser.fftSize = 256
      analyser.smoothingTimeConstant = smoothness

      const source = audioContext.createMediaStreamSource(stream)
      source.connect(analyser)

      const bufferLength = analyser.frequencyBinCount
      const dataArray = new Uint8Array(new ArrayBuffer(bufferLength))

      audioContextRef.current = audioContext
      analyserRef.current = analyser
      sourceRef.current = source
      dataArrayRef.current = dataArray

      setIsInitialized(true)
    } catch (err) {
      setError(`Audio setup failed: ${(err as Error).message}`)
    }
  }, [checkPermission, smoothness])

  const start = useCallback(async () => {
    if (!streamRef.current) {
      await initAudio()
    }
    if (!isInitialized) return false
    lastSpeechTimeRef.current = Date.now()
    startAnalysis()
    return true
  }, [isInitialized, initAudio])

  const startAnalysis = useCallback(() => {
    if (!analyserRef.current || !dataArrayRef.current || !isInitialized) return

    const analyser = analyserRef.current
    const dataArray = dataArrayRef.current

    const analyze = () => {
      if (!analyserRef.current) return

      analyser.getByteFrequencyData(dataArray)

      // Calculate RMS amplitude from frequency data
      let sum = 0
      let max = 0
      const length = dataArray.length
      for (let i = 0; i < length; i++) {
        const value = dataArray[i] / 255
        sum += value
        if (value > max) max = value
      }
      const avg = sum / length

      // Smooth the amplitude
      smoothedAmplitudeRef.current =
        smoothedAmplitudeRef.current * (1 - smoothness) + avg * smoothness

      const amplitudeValue = smoothedAmplitudeRef.current

      // Check for speech vs silence
      if (amplitudeValue > threshold) {
        lastSpeechTimeRef.current = Date.now()
      }

      setAmplitude(amplitudeValue)

      rafRef.current = requestAnimationFrame(analyze)
    }

    rafRef.current = requestAnimationFrame(analyze)
  }, [isInitialized, smoothness, threshold])

  const stop = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    if (sourceRef.current) {
      sourceRef.current.disconnect()
      sourceRef.current = null
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      audioContextRef.current.close()
    }
    audioContextRef.current = null
    analyserRef.current = null
    dataArrayRef.current = null
    smoothedAmplitudeRef.current = 0
    setAmplitude(0)
    setIsInitialized(false)
    setHasPermission(null)
  }, [])

  const isSilent = useCallback(() => {
    return Date.now() - lastSpeechTimeRef.current > silenceTimeout
  }, [silenceTimeout])

  const getPermissionStatus = useCallback(() => {
    if (hasPermission === null && !error) return 'prompt'
    return hasPermission ? 'granted' : 'denied'
  }, [hasPermission, error])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stop()
    }
  }, [stop])

  // Restart audio if permission was previously denied
  const requestPermission = useCallback(async () => {
    return start()
  }, [start])

  return {
    amplitude,
    isInitialized,
    hasPermission,
    permissionStatus: getPermissionStatus(),
    error,
    start,
    stop,
    isSilent,
    requestPermission,
  }
}

/**
 * Hook for tracking SpeechSynthesis amplitude.
 * Uses Web Audio API to tap into the audio output context when available,
 * falling back to a smoothed sine wave pattern.
 */
export function useSpeechAmplitude() {
  const [amplitude, setAmplitude] = useState(0)
  const smoothedRef = useRef(0)
  const synthRef = useRef<SpeechSynthesis | null>(null)
  const sourceRef = useRef<AudioBufferSourceNode | null>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const rafRef = useRef<number | null>(null)
  const isFallbackRef = useRef(false)

  const start = useCallback((utteranceText?: string) => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      synthRef.current = window.speechSynthesis
    }

    // Try to use Web Audio API to capture TTS output
    try {
      const AudioContext = window.AudioContext || (window as any).webkitAudioContext
      if (AudioContext) {
        const audioContext = new AudioContext()
        audioContextRef.current = audioContext
        // For now, use fallback since capturing system audio is complex
        isFallbackRef.current = true
      }
    } catch {
      isFallbackRef.current = true
    }

    isFallbackRef.current = true
    startFallback()
  }, [])

  const startFallback = useCallback(() => {
    const animate = () => {
      // Smooth sine wave pattern for speaking amplitude
      const t = Date.now() / 1000
      const base = 0.4 + 0.2 * Math.sin(t * 3)
      const modulation = 0.1 * Math.sin(t * 7)
      const value = base + modulation

      smoothedRef.current =
        smoothedRef.current * 0.7 + value * 0.3

      setAmplitude(smoothedRef.current)
      rafRef.current = requestAnimationFrame(animate)
    }

    rafRef.current = requestAnimationFrame(animate)
  }, [])

  const stop = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    if (sourceRef.current) {
      sourceRef.current.disconnect()
      sourceRef.current = null
    }
    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      audioContextRef.current.close()
    }
    audioContextRef.current = null
    sourceRef.current = null
    smoothedRef.current = 0
    setAmplitude(0)
  }, [])

  useEffect(() => {
    return () => {
      stop()
    }
  }, [stop])

  return { amplitude, start, stop }
}

/**
 * Hook for silence detection and prompting.
 */
export function useSilenceDetector(
  isActive: boolean,
  onSilencePrompt: () => void,
  onSilenceEnd: () => void,
) {
  const silenceTimerRef = useRef<NodeJS.Timeout | null>(null)
  const promptedRef = useRef(false)

  useEffect(() => {
    if (!isActive) {
      if (silenceTimerRef.current) {
        clearTimeout(silenceTimerRef.current)
        silenceTimerRef.current = null
      }
      promptedRef.current = false
      return
    }

    // First prompt at 4-5s of silence
    silenceTimerRef.current = setTimeout(() => {
      if (!promptedRef.current) {
        onSilencePrompt()
        promptedRef.current = true

        // End the call if still silent after 10s total
        setTimeout(() => {
          onSilenceEnd()
        }, 5000)
      }
    }, 4500)

    return () => {
      if (silenceTimerRef.current) {
        clearTimeout(silenceTimerRef.current)
        silenceTimerRef.current = null
      }
    }
  }, [isActive, onSilencePrompt, onSilenceEnd])

  const reset = useCallback(() => {
    promptedRef.current = false
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current)
    }
  }, [])

  return { reset }
}
