import { useEffect, useState } from 'react'

const tracks = {
  hub: { source: '/audio/if-we-being-real.mp3', startAt: 0 },
  wrapped: { source: '/audio/burn-this-shit-down.mp3', startAt: 171 },
  winner: { source: '/audio/legends-never-die.mp3', startAt: 0 }
}

function createTrackEngine(cue, onError) {
  const { source, startAt } = tracks[cue]
  const audio = new Audio(source)
  audio.preload = 'auto'
  audio.loop = startAt === 0
  let disposed = false

  function seekToStart() {
    if (!disposed) audio.currentTime = startAt
  }

  function restartSegment() {
    if (disposed || startAt === 0) return
    audio.currentTime = startAt
    audio.play().catch(onError)
  }

  if (startAt > 0) audio.addEventListener('ended', restartSegment)

  return {
    async start() {
      if (startAt > 0) {
        if (audio.readyState >= HTMLMediaElement.HAVE_METADATA) {
          seekToStart()
        } else {
          audio.addEventListener('loadedmetadata', seekToStart, { once: true })
        }
      }
      await audio.play()
    },
    stop() {
      disposed = true
      audio.removeEventListener('loadedmetadata', seekToStart)
      audio.removeEventListener('ended', restartSegment)
      audio.pause()
      audio.currentTime = 0
    }
  }
}

export default function AwardSoundtrack({ cue }) {
  const [audioError, setAudioError] = useState('')

  useEffect(() => {
    let active = true
    let started = false
    let starting = false
    let engine = null

    function removeInputListeners() {
      window.removeEventListener('pointerdown', startFromInput)
      window.removeEventListener('keydown', startFromInput)
    }

    async function start() {
      if (!active || started || starting) return
      starting = true

      try {
        engine ||= createTrackEngine(cue, error => {
          if (active) {
            setAudioError(error instanceof Error ? error.message : 'Could not continue the soundtrack.')
          }
        })
        await engine.start()
        if (!active) {
          engine.stop()
          return
        }
        started = true
        setAudioError('')
        removeInputListeners()
      } catch (error) {
        starting = false
        if (error?.name === 'NotAllowedError' || error?.name === 'SecurityError') return
        engine?.stop()
        engine = null
        removeInputListeners()
        if (active) {
          setAudioError(error instanceof Error ? error.message : 'Could not start the soundtrack.')
        }
      }
    }

    function startFromInput() {
      void start()
    }

    window.addEventListener('pointerdown', startFromInput)
    window.addEventListener('keydown', startFromInput)
    void start()

    return () => {
      active = false
      removeInputListeners()
      engine?.stop()
    }
  }, [cue])

  return audioError
    ? <div className="award-soundtrack"><span className="soundtrack-error" role="status">{audioError}</span></div>
    : null
}
