import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import AwardSoundtrack from '../components/AwardSoundtrack'
import AwardGlassDefs from '../components/AwardGlassDefs'
import { supabase, supabaseConfigError } from '../supabase'
import awardPlayerQuote from '../utils/awardPlayerQuote'
import '../styles/awards.css'

const edition = String(new Date().getFullYear())
const votesKey = `pitch-award-votes-${edition}`
const winnerKey = `pitch-award-winner-${edition}`
const ceremonySeenKey = `pitch-award-ceremony-seen-${edition}`

function readSavedVotes() {
  try {
    const value = JSON.parse(localStorage.getItem(votesKey) || '[]')
    return Array.isArray(value) ? value : []
  } catch {
    return []
  }
}

function hasReachedNairobiDeadline() {
  return millisecondsUntilNairobiDeadline() === 0
}

function millisecondsUntilNairobiDeadline() {
  const nairobiNow = Date.now() + 3 * 60 * 60 * 1000
  const deadline = Date.UTC(Number(edition) + 1, 0, 1)
  return Math.max(0, deadline - nairobiNow)
}

function formatCountdown(milliseconds) {
  const totalSeconds = Math.ceil(milliseconds / 1000)
  const days = Math.floor(totalSeconds / 86400)
  const hours = Math.floor((totalSeconds % 86400) / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  const clock = [hours, minutes, seconds]
    .map(value => String(value).padStart(2, '0'))
    .join(':')
  return days > 0 ? `${days}d ${clock}` : clock
}

export default function AwardNomineesPage({ onNavigate, selectedPlayerId, onChoosePlayer }) {
  const [players, setPlayers] = useState([])
  const [stats, setStats] = useState([])
  const [votes, setVotes] = useState(() => readSavedVotes())
  const [winnerId, setWinnerId] = useState(() => localStorage.getItem(winnerKey) || '')
  const [ceremonyWinnerId, setCeremonyWinnerId] = useState('')
  const [ceremonyNameVisible, setCeremonyNameVisible] = useState(false)
  const [pendingNomination, setPendingNomination] = useState(null)
  const [savingNomination, setSavingNomination] = useState(false)
  const [countdown, setCountdown] = useState(() => millisecondsUntilNairobiDeadline())
  const [finalCountdownDismissed, setFinalCountdownDismissed] = useState(false)
  const [loading, setLoading] = useState(Boolean(supabase))
  const [error, setError] = useState(supabaseConfigError)
  const [sharedBallotAvailable, setSharedBallotAvailable] = useState(true)
  const [sharedBallotNotice, setSharedBallotNotice] = useState('')
  const revealStarted = useRef(false)
  const savingNominationRef = useRef(false)
  const nominationDialogRef = useRef(null)
  const cancelNominationRef = useRef(null)
  const hasPendingNomination = Boolean(pendingNomination)

  useEffect(() => {
    if (!supabase) return

    let active = true
    async function load() {
      setLoading(true)
      try {
        const [playerResult, matchesResult] = await Promise.all([
          supabase
            .from('players')
            .select('id, name, shirt_number, position, photo_url, is_active')
            .eq('is_active', true)
            .order('shirt_number', { ascending: true }),
          supabase
            .from('matches')
            .select('id')
            .gte('match_date', `${edition}-01-01`)
            .lt('match_date', `${Number(edition) + 1}-01-01`)
        ])

        if (playerResult.error) throw playerResult.error
        if (matchesResult.error) throw matchesResult.error
        if (!active) return

        const seasonMatches = matchesResult.data || []
        const statsResult = seasonMatches.length
          ? await supabase
            .from('player_match_stats')
            .select('player_id, minutes_played, goals, assists, saves, rating')
            .in('match_id', seasonMatches.map(match => match.id))
          : { data: [], error: null }

        if (statsResult.error) throw statsResult.error
        if (!active) return

        setPlayers(playerResult.data || [])
        setStats(statsResult.data || [])
        setError('')

        try {
          const [votesResult, winnerResult] = await Promise.all([
            supabase.from('award_votes')
              .select('voter_player_id, nominee_player_id')
              .eq('edition', edition),
            supabase
              .from('award_winners')
              .select('player_id')
              .eq('edition', edition)
              .maybeSingle()
          ])

          if (!active) return
          if (!votesResult.error) {
            setSharedBallotAvailable(true)
            setSharedBallotNotice('')
            const databaseVotes = votesResult.data || []
            if (databaseVotes.length > 0) {
              const byVoter = new Map(databaseVotes.map(vote => [vote.voter_player_id, vote]))
              readSavedVotes().forEach(vote => {
                if (!byVoter.has(vote.voter_player_id)) {
                  byVoter.set(vote.voter_player_id, vote)
                }
              })
              const mergedVotes = [...byVoter.values()]
              setVotes(mergedVotes)
              localStorage.setItem(votesKey, JSON.stringify(mergedVotes))
            }
          } else {
            setSharedBallotAvailable(false)
            setSharedBallotNotice('Ballot storage is not set up in Supabase yet. Your selection is saved on this device; apply the award migrations to share ballots.')
          }
          if (!winnerResult.error) {
            const savedWinnerId = winnerResult.data?.player_id || localStorage.getItem(winnerKey) || ''
            setWinnerId(savedWinnerId)
            if (
              winnerResult.data?.player_id &&
              hasReachedNairobiDeadline() &&
              localStorage.getItem(ceremonySeenKey) !== savedWinnerId
            ) {
              localStorage.setItem(ceremonySeenKey, savedWinnerId)
              setCeremonyNameVisible(false)
              setCeremonyWinnerId(savedWinnerId)
            }
          } else {
            setSharedBallotAvailable(false)
            setSharedBallotNotice('Ballot storage is not set up in Supabase yet. Your selection is saved on this device; apply the award migrations to share ballots.')
          }
        } catch (loadError) {
          setSharedBallotAvailable(false)
          setSharedBallotNotice(typeof loadError?.message === 'string'
            ? `Shared ballots are unavailable: ${loadError.message}`
            : 'Shared ballots are unavailable. Your selection can be saved on this device.')
        }
      } catch (loadError) {
        if (active) {
          setError(typeof loadError?.message === 'string' ? loadError.message : 'Could not load award data.')
        }
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => { active = false }
  }, [])

  const totals = useMemo(() => {
    const map = new Map()
    stats.forEach(row => {
      const current = map.get(row.player_id) || {
        appearances: 0,
        minutes: 0,
        goals: 0,
        assists: 0,
        saves: 0,
        ratingTotal: 0,
        ratedAppearances: 0
      }
      const minutes = Number(row.minutes_played) || 0
      current.minutes += minutes
      current.goals += Number(row.goals) || 0
      current.assists += Number(row.assists) || 0
      current.saves += Number(row.saves) || 0
      if (minutes > 0) {
        current.appearances += 1
        if (row.rating != null) {
          current.ratingTotal += Number(row.rating) || 0
          current.ratedAppearances += 1
        }
      }
      map.set(row.player_id, current)
    })
    return map
  }, [stats])

  const nomineeIds = useMemo(
    () => [...new Set(votes.map(vote => vote.nominee_player_id))],
    [votes]
  )

  const myNomineeId = votes.find(vote => vote.voter_player_id === selectedPlayerId)?.nominee_player_id || ''

  const aiRankings = useMemo(() => {
    return nomineeIds
      .map(playerId => {
        const total = totals.get(playerId) || {}
        const votesReceived = votes.filter(vote => vote.nominee_player_id === playerId).length
        const averageRating = total.ratedAppearances
          ? total.ratingTotal / total.ratedAppearances
          : 0
        const score =
          averageRating * 4 +
          (Number(total.goals) || 0) * 2 +
          (Number(total.assists) || 0) * 1.5 +
          (Number(total.appearances) || 0) * 0.25 +
          (Number(total.saves) || 0) * 0.1 +
          votesReceived * 2
        return {
          playerId,
          score,
          votesReceived,
          averageRating,
          goals: Number(total.goals) || 0,
          assists: Number(total.assists) || 0
        }
      })
      .sort((a, b) =>
        b.score - a.score ||
        b.votesReceived - a.votesReceived ||
        b.goals - a.goals ||
        b.assists - a.assists ||
        b.averageRating - a.averageRating
      )
  }, [nomineeIds, totals, votes])

  useEffect(() => {
    const timer = window.setInterval(() => {
      const remaining = millisecondsUntilNairobiDeadline()
      setCountdown(remaining)
      if (
        remaining === 0 &&
        nomineeIds.length > 0 &&
        !winnerId &&
        aiRankings.length > 0 &&
        !revealStarted.current
      ) {
        revealStarted.current = true
        if (supabase && sharedBallotAvailable) {
          void supabase.rpc('reveal_ballon_dor_winner', { p_edition: edition })
            .then(({ data, error: revealError }) => {
              if (revealError) throw revealError
              if (typeof data !== 'string') throw new Error('The award service returned no winner.')
              setWinnerId(data)
              localStorage.setItem(winnerKey, data)
              localStorage.setItem(ceremonySeenKey, data)
              setCeremonyNameVisible(false)
              setCeremonyWinnerId(data)
              setError('')
            })
            .catch(revealError => {
              const message = typeof revealError?.message === 'string' ? revealError.message : ''
              const awardSchemaMissing = /award_winners|reveal_ballon_dor_winner|schema cache|does not exist|not found/i.test(message)
              if (awardSchemaMissing && aiRankings[0]) {
                const localWinnerId = aiRankings[0].playerId
                setWinnerId(localWinnerId)
                localStorage.setItem(winnerKey, localWinnerId)
                localStorage.setItem(ceremonySeenKey, localWinnerId)
                setCeremonyNameVisible(false)
                setCeremonyWinnerId(localWinnerId)
                setSharedBallotAvailable(false)
                setSharedBallotNotice('The award migration is required to lock this result for everyone. This reveal is saved on this device only.')
              } else {
                setError(message
                  ? `The AI winner could not be finalized: ${message}`
                  : 'The AI winner could not be finalized.')
                revealStarted.current = false
              }
            })
        } else {
          const playerId = aiRankings[0].playerId
          setWinnerId(playerId)
          localStorage.setItem(winnerKey, playerId)
          localStorage.setItem(ceremonySeenKey, playerId)
          setCeremonyNameVisible(false)
          setCeremonyWinnerId(playerId)
          setError('')
        }
      }
    }, 1000)
    return () => window.clearInterval(timer)
  }, [nomineeIds, winnerId, aiRankings, sharedBallotAvailable])

  useEffect(() => {
    if (!ceremonyWinnerId) return
    const timer = window.setTimeout(() => setCeremonyNameVisible(true), 1700)
    return () => window.clearTimeout(timer)
  }, [ceremonyWinnerId])

  useEffect(() => {
    if (!hasPendingNomination) return

    const previousFocus = document.activeElement
    const focusFrame = window.requestAnimationFrame(() => cancelNominationRef.current?.focus())
    function handleDialogKeyDown(event) {
      if (event.key === 'Escape' && !savingNominationRef.current) {
        setPendingNomination(null)
        return
      }
      if (event.key !== 'Tab') return

      const buttons = nominationDialogRef.current?.querySelectorAll('button:not(:disabled)')
      if (!buttons?.length) return
      const firstButton = buttons[0]
      const lastButton = buttons[buttons.length - 1]
      if (event.shiftKey && document.activeElement === firstButton) {
        event.preventDefault()
        lastButton.focus()
      } else if (!event.shiftKey && document.activeElement === lastButton) {
        event.preventDefault()
        firstButton.focus()
      }
    }

    window.addEventListener('keydown', handleDialogKeyDown)
    return () => {
      window.cancelAnimationFrame(focusFrame)
      window.removeEventListener('keydown', handleDialogKeyDown)
      if (previousFocus instanceof HTMLElement && !previousFocus.hasAttribute('disabled')) {
        previousFocus.focus()
      }
    }
  }, [hasPendingNomination])

  function requestNomination(nomineePlayerId) {
    if (!selectedPlayerId) {
      setError('Choose your player from the PITCH header before submitting your one nomination.')
      return
    }
    if (winnerId || hasReachedNairobiDeadline()) return
    if (nomineePlayerId === myNomineeId) return

    setPendingNomination({
      nomineePlayerId,
      voterPlayerId: selectedPlayerId,
      previousNomineePlayerId: myNomineeId
    })
  }

  async function confirmNomination() {
    if (!pendingNomination || savingNomination) return
    if (winnerId || hasReachedNairobiDeadline()) {
      setPendingNomination(null)
      return
    }

    const { nomineePlayerId, voterPlayerId } = pendingNomination
    const nextVotes = [
      ...votes.filter(vote => vote.voter_player_id !== voterPlayerId),
      { voter_player_id: voterPlayerId, nominee_player_id: nomineePlayerId }
    ]
    setVotes(nextVotes)
    localStorage.setItem(votesKey, JSON.stringify(nextVotes))
    setError('')
    savingNominationRef.current = true
    setSavingNomination(true)

    try {
      if (supabase && sharedBallotAvailable) {
        const { error: saveError } = await supabase
          .from('award_votes')
          .upsert({
            edition,
            voter_player_id: voterPlayerId,
            nominee_player_id: nomineePlayerId
          }, { onConflict: 'edition,voter_player_id' })
        if (saveError) throw saveError
      }
    } catch (saveError) {
      setSharedBallotAvailable(false)
      setSharedBallotNotice(typeof saveError?.message === 'string'
        ? `Saved on this device. Shared ballot sync failed: ${saveError.message}`
        : 'Saved on this device, but shared ballot sync failed.')
    } finally {
      savingNominationRef.current = false
      setSavingNomination(false)
      setPendingNomination(null)
    }
  }

  const ceremonyWinner = players.find(player => player.id === ceremonyWinnerId)
  const ceremonyWinnerQuote = ceremonyWinner
    ? awardPlayerQuote(ceremonyWinner, totals.get(ceremonyWinner.id))
    : ''
  const pendingNominee = players.find(player => player.id === pendingNomination?.nomineePlayerId)
  const currentVoter = players.find(player => player.id === pendingNomination?.voterPlayerId)
  const previousNominee = players.find(
    player => player.id === pendingNomination?.previousNomineePlayerId
  )
  const noNomineesAfterCutoff = countdown === 0 && nomineeIds.length === 0
  const showFinalCountdown =
    countdown > 0 &&
    countdown <= 30_000 &&
    !finalCountdownDismissed &&
    !ceremonyWinner

  return (
    <section className={`awards-inner nominees-page${ceremonyWinner || noNomineesAfterCutoff ? ' is-revealing' : ''}`}>
      <AwardGlassDefs />
      <nav className="award-context-nav" aria-label="Ballon d'Or sections">
        <button type="button" onClick={() => onNavigate('awards')}>← AWARD HUB</button>
        <span aria-current="page">NOMINEES</span>
        <button type="button" onClick={() => onNavigate('award-wrapped')}>WRAPPED →</button>
      </nav>

      <AnimatePresence>
        {showFinalCountdown && (
          <motion.div
            className="ballon-ceremony-overlay final-countdown-overlay"
            role="dialog"
            aria-modal="true"
            aria-label="Final countdown before the Ballon d'Or reveal"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: .24 }}
            onKeyDown={event => {
              if (event.key === 'Escape') {
                setFinalCountdownDismissed(true)
              } else if (event.key === 'Tab') {
                event.preventDefault()
              }
            }}
          >
            <div className="ceremony-light" aria-hidden="true" />
            <div className="ceremony-content final-countdown-content">
              <span className="ceremony-edition">PITCH · {edition}</span>
              <p>THE WINNER IS REVEALED IN</p>
              <strong
                className="final-countdown-clock"
                role="timer"
                aria-label={`${formatCountdown(countdown)} until Nairobi midnight`}
              >
                {formatCountdown(countdown)}
              </strong>
              <span className="final-countdown-location">NAIROBI MIDNIGHT</span>
              <p className="final-countdown-note">Your ballot can still be changed before the clock reaches zero.</p>
              <button
                type="button"
                autoFocus
                onClick={() => setFinalCountdownDismissed(true)}
              >
                EDIT YOUR BALLOT
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <header className="awards-page-heading">
        <div className="awards-heading-copy">
          <span>BALLON D’OR / {edition}</span>
          <h1>NOMINEES</h1>
          <p>One player. One ballot. Choose your pick for this season.</p>
        </div>
        <div className="awards-heading-meta">
          <div className="midnight-countdown">
            <small>MIDNIGHT REVEAL · NAIROBI</small>
            <strong>{formatCountdown(countdown)}</strong>
          </div>
          {selectedPlayerId && (
            <div className="ballot-identity">
              <span>YOUR BALLOT</span>
              <strong>{players.find(player => player.id === selectedPlayerId)?.name || 'PLAYER'}</strong>
            </div>
          )}
        </div>
      </header>

      {error && <p className="awards-status-error" role="alert">{error}</p>}
      {sharedBallotNotice && <p className="awards-shared-notice" role="status">{sharedBallotNotice}</p>}

      <div className="nominee-toolbar">
        <p>
          {nomineeIds.length
            ? 'Change your nomination anytime before midnight Nairobi time.'
            : 'No nominees yet. The first ballot starts the shortlist.'}
        </p>
        <div>
          <span>{nomineeIds.length} NOMINEES</span>
          {!selectedPlayerId && (
            <button type="button" className="gold-button" onClick={onChoosePlayer}>
              CHOOSE YOUR PITCH PROFILE
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <p className="awards-loading">Loading the award shortlist…</p>
      ) : players.length === 0 ? (
        <div className="awards-empty">
          <h2>No active players registered</h2>
          <p>Add players before building the nominee list.</p>
        </div>
      ) : (
        <div className="nominee-grid">
          {players.map(player => {
            const isNominee = nomineeIds.includes(player.id)
            const isMyNominee = myNomineeId === player.id
            const isWinner = winnerId === player.id
            const aiRank = aiRankings.findIndex(candidate => candidate.playerId === player.id) + 1
            const total = totals.get(player.id) || {}
            const averageRating = total.ratedAppearances
              ? total.ratingTotal / total.ratedAppearances
              : null
            const quote = awardPlayerQuote(player, { ...total, averageRating })
            return (
              <article
                key={player.id}
                className={`nominee-card${isNominee ? ' selected' : ''}${isWinner ? ' winner' : ''}${isMyNominee ? ' my-nominee' : ''}`}
              >
                <button
                  type="button"
                  className="nominee-card-action"
                  aria-label={`${isMyNominee ? 'Your current nominee' : myNomineeId ? 'Change your nominee to' : 'Nominate'} ${player.name}`}
                  aria-pressed={isMyNominee}
                  disabled={!selectedPlayerId || Boolean(winnerId) || hasReachedNairobiDeadline() || loading || isMyNominee}
                  onClick={() => requestNomination(player.id)}
                />
                <span className="nominee-select" aria-hidden="true">
                  <span>
                    {isMyNominee
                      ? 'YOUR NOMINATION'
                      : myNomineeId
                        ? 'CHANGE NOMINATION'
                        : isNominee
                          ? 'NOMINATED'
                          : 'NOMINATE'}
                  </span>
                  <strong>{isMyNominee ? '✓' : isNominee ? String(votes.filter(vote => vote.nominee_player_id === player.id).length) : '+'}</strong>
                </span>
                <div className="nominee-portrait">
                  {player.photo_url
                    ? <img src={player.photo_url} alt={`${player.name} portrait`} loading="lazy" />
                    : <span>{player.name.split(/\s+/).map(part => part[0]).join('').slice(0, 2)}</span>}
                </div>
                <div className="nominee-details">
                  <span>#{player.shirt_number ?? '—'} / {player.position || 'PLAYER'}</span>
                  <h2>{player.name}</h2>
                  {isWinner && <b>{edition} WINNER</b>}
                  {isNominee && !isWinner && aiRank > 0 && <b>AI RANK #{aiRank}</b>}
                  {isNominee && aiRank > 0 && (
                    <small className="ai-score-reasons">
                      {aiRankings[aiRank - 1].votesReceived} votes · {total.goals || 0} goals · {averageRating?.toFixed(1) || '—'} rating
                    </small>
                  )}
                </div>
                <div className="nominee-stats">
                  <span><strong>{averageRating?.toFixed(1) || '—'}</strong><small>RATING</small></span>
                  <span><strong>{total.goals || 0}</strong><small>GOALS</small></span>
                  <span><strong>{total.assists || 0}</strong><small>ASSISTS</small></span>
                  <span><strong>{total.appearances || 0}</strong><small>APPS</small></span>
                </div>
                <blockquote className="nominee-quote">
                  <span>SEASON LINE</span>
                  <p>{quote}</p>
                </blockquote>
              </article>
            )
          })}
        </div>
      )}

      <AnimatePresence>
        {ceremonyWinner && (
          <motion.div
            className="ballon-ceremony-overlay"
            role="dialog"
            aria-modal="true"
            aria-label={`${edition} Ballon d'Or winner reveal`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div
              className="ceremony-light"
            />
            <motion.div
              className="ceremony-content"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: .32, ease: [0.22, 1, 0.36, 1] }}
            >
              <span className="ceremony-edition">PITCH · {edition}</span>
              <p>THE AI-SELECTED BALLON D’OR</p>
              <AwardSoundtrack cue="winner" />
              <div className="ceremony-pedestal-stage">
                <span className="ceremony-trophy" aria-hidden="true">✦</span>
              {ceremonyNameVisible ? (
                <motion.div
                  className="ceremony-podium"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: .32, ease: [0.22, 1, 0.36, 1] }}
                >
                    <div className="ceremony-podium-name">
                      <h2>{ceremonyWinner.name}</h2>
                      <span>WINNER · {edition}</span>
                    </div>
                    <div className="ceremony-podium-base" aria-hidden="true">BALLON D’OR</div>
                </motion.div>
              ) : (
                <strong className="ceremony-wait">
                  AND THE AWARD GOES TO…
                </strong>
              )}
              </div>
              {ceremonyNameVisible && (
                <blockquote className="ceremony-quote">
                  <span>THE WINNER’S SEASON LINE</span>
                  <p>{ceremonyWinnerQuote}</p>
                </blockquote>
              )}
              {ceremonyNameVisible && (
                <button type="button" onClick={() => setCeremonyWinnerId('')}>CONTINUE</button>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {pendingNominee && (
          <motion.div
            className="awards-confirm-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={event => {
              if (event.target === event.currentTarget && !savingNomination) {
                setPendingNomination(null)
              }
            }}
          >
            <motion.section
              ref={nominationDialogRef}
              className="awards-confirm-dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby="nomination-confirm-title"
              aria-describedby="nomination-confirm-copy"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              transition={{ duration: .2, ease: 'easeOut' }}
            >
              <span className="confirm-eyebrow">YOUR {edition} BALLOT</span>
              <h2 id="nomination-confirm-title">
                {previousNominee ? 'Change your nominee?' : 'Nominate this player?'}
              </h2>
              <p id="nomination-confirm-copy">
                {previousNominee
                  ? `Switch your vote from ${previousNominee.name} to ${pendingNominee.name}?`
                  : `Do you want ${pendingNominee.name} to be your nominee?`}
              </p>
              <small>Voting as {currentVoter?.name || 'your selected PITCH profile'}</small>
              <div className="awards-confirm-actions">
                <button
                  ref={cancelNominationRef}
                  type="button"
                  className="confirm-cancel"
                  disabled={savingNomination}
                  onClick={() => setPendingNomination(null)}
                >
                  NO, GO BACK
                </button>
                <button
                  type="button"
                  className="confirm-yes"
                  disabled={savingNomination}
                  onClick={confirmNomination}
                >
                  {savingNomination ? 'SAVING…' : previousNominee ? 'YES, CHANGE VOTE' : 'YES, NOMINATE'}
                </button>
              </div>
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {noNomineesAfterCutoff && (
          <motion.div
            className="ballon-ceremony-overlay no-nominee-overlay"
            role="status"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div className="ceremony-content">
              <span className="ceremony-edition">PITCH · {edition}</span>
              <h2>No nominee this season.</h2>
              <p>No ballots were cast, so there is no eligible winner to reveal.</p>
              <button type="button" onClick={() => onNavigate('awards')}>BACK TO AWARDS</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

    </section>
  )
}
