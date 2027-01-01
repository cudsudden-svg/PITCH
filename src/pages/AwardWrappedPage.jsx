import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import AwardSoundtrack from '../components/AwardSoundtrack'
import AwardGlassDefs from '../components/AwardGlassDefs'
import { supabase } from '../supabase'
import awardPlayerQuote from '../utils/awardPlayerQuote'
import { getAwardSchedule } from '../utils/awardSchedule'
import '../styles/awards.css'

function readSavedNominees(votesKey) {
  try {
    const votes = JSON.parse(localStorage.getItem(votesKey) || '[]')
    return Array.isArray(votes)
      ? [...new Set(votes.map(vote => vote.nominee_player_id).filter(Boolean))]
      : []
  } catch {
    return []
  }
}

export default function AwardWrappedPage({ onNavigate, selectedPlayerId }) {
  const edition = getAwardSchedule().edition
  const votesKey = `pitch-award-votes-${edition}`
  const winnerKey = `pitch-award-random-winner-${edition}`
  const [slide, setSlide] = useState(0)
  const [players, setPlayers] = useState([])
  const [stats, setStats] = useState([])
  const [nominees, setNominees] = useState(() => readSavedNominees(votesKey))
  const [winnerId, setWinnerId] = useState(() => localStorage.getItem(winnerKey) || '')
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    if (!supabase) return
    let active = true

    async function load() {
      try {
        const [playersResult, matchesResult, nomineesResult, winnerResult] = await Promise.all([
          supabase.from('players').select('id, name, shirt_number, position, photo_url, is_active'),
          supabase.from('matches')
            .select('id')
            .gte('match_date', `${edition}-01-01`)
            .lt('match_date', `${Number(edition) + 1}-01-01`),
          supabase.from('award_votes').select('nominee_player_id').eq('edition', edition),
          supabase.from('award_winners').select('player_id').eq('edition', edition).maybeSingle()
        ])
        if (playersResult.error) throw playersResult.error
        if (matchesResult.error) throw matchesResult.error
        if (!active) return
        const matchIds = (matchesResult.data || []).map(match => match.id)
        const statsResult = matchIds.length
          ? await supabase
            .from('player_match_stats')
            .select('player_id, minutes_played, goals, assists, saves, rating')
            .in('match_id', matchIds)
          : { data: [], error: null }
        if (statsResult.error) throw statsResult.error
        setPlayers(playersResult.data || [])
        setStats(statsResult.data || [])
        if (!nomineesResult.error) {
          const databaseNominees = [...new Set((nomineesResult.data || []).map(row => row.nominee_player_id))]
          if (databaseNominees.length > 0) setNominees(databaseNominees)
        }
        if (!winnerResult.error && winnerResult.data?.player_id) {
          setWinnerId(winnerResult.data.player_id)
        }
      } catch (loadError) {
        if (active) {
          setLoadError(typeof loadError?.message === 'string'
            ? loadError.message
            : 'Could not load Ballon d’Or Wrapped data.')
        }
      }
    }

    load()
    return () => { active = false }
  }, [edition])

  const totals = useMemo(() => {
    const map = new Map()
    stats.forEach(row => {
      const current = map.get(row.player_id) || { appearances: 0, minutes: 0, goals: 0, assists: 0, saves: 0, ratings: [] }
      if (Number(row.minutes_played) > 0) current.appearances += 1
      current.minutes += Number(row.minutes_played) || 0
      current.goals += Number(row.goals) || 0
      current.assists += Number(row.assists) || 0
      current.saves += Number(row.saves) || 0
      if (Number(row.minutes_played) > 0 && row.rating != null) {
        current.ratings.push(Number(row.rating))
      }
      map.set(row.player_id, current)
    })
    return [...map.entries()].map(([id, value]) => ({
      id,
      ...value,
      averageRating: value.ratings.length
        ? value.ratings.reduce((sum, rating) => sum + rating, 0) / value.ratings.length
        : 0
    }))
  }, [stats])

  const nomineePlayers = players.filter(player => nominees.includes(player.id))
  const winner = players.find(player => player.id === winnerId)
  const topScorer = [...totals].sort((a, b) => b.goals - a.goals)[0]
  const topScorerPlayer = players.find(player => player.id === topScorer?.id)
  const topAssister = [...totals].sort((a, b) => b.assists - a.assists)[0]
  const topAssisterPlayer = players.find(player => player.id === topAssister?.id)
  const topRated = [...totals].sort((a, b) => b.averageRating - a.averageRating)[0]
  const topRatedPlayer = players.find(player => player.id === topRated?.id)
  const totalGoals = totals.reduce((sum, player) => sum + player.goals, 0)
  const selectedPlayer = players.find(player => player.id === selectedPlayerId)
  const selectedTotals = totals.find(player => player.id === selectedPlayerId)
  const personalAverage = selectedTotals?.averageRating

  const slides = [
    { type: 'season', eyebrow: `PITCH AWARDS · ${edition}`, title: 'THE SEASON', copy: 'Every performance became part of the story.' },
    { type: 'contenders', eyebrow: 'THE CONTENDERS', title: `${nomineePlayers.length} NOMINEES`, copy: 'The players selected for the race.' },
    { type: 'numbers', eyebrow: 'THE NUMBERS', title: `${totalGoals} GOALS`, copy: 'One season. One shared total. Countless defining moments.' },
    { type: 'scorer', eyebrow: 'THE FINISH', title: topScorerPlayer?.name || 'NO SCORER', copy: `${topScorer?.goals || 0} goals led the season.` },
    { type: 'assister', eyebrow: 'THE CREATORS', title: topAssisterPlayer?.name || 'NO ASSISTS', copy: `${topAssister?.assists || 0} assists shaped the race.` },
    { type: 'rating', eyebrow: 'THE STANDARD', title: topRatedPlayer?.name || 'NO RATING', copy: `${topRated?.averageRating ? topRated.averageRating.toFixed(1) : '—'} average match rating.` },
    {
      type: 'personal',
      eyebrow: 'YOUR SEASON',
      title: selectedPlayer?.name || 'CHOOSE YOUR PLAYER',
      copy: 'Your season, told through your own match record.',
      quote: selectedPlayer ? awardPlayerQuote(selectedPlayer, selectedTotals) : ''
    },
    { type: 'personal-goals', eyebrow: `${selectedPlayer?.name || 'YOUR'} · THE FINISH`, title: String(selectedTotals?.goals || 0), copy: 'GOALS SCORED THIS SEASON' },
    { type: 'personal-assists', eyebrow: `${selectedPlayer?.name || 'YOUR'} · THE CREATION`, title: String(selectedTotals?.assists || 0), copy: 'ASSISTS THIS SEASON' },
    { type: 'personal-appearances', eyebrow: `${selectedPlayer?.name || 'YOUR'} · THE COMMITMENT`, title: String(selectedTotals?.appearances || 0), copy: 'MATCH APPEARANCES THIS SEASON' },
    { type: 'personal-rating', eyebrow: `${selectedPlayer?.name || 'YOUR'} · YOUR STANDARD`, title: personalAverage ? personalAverage.toFixed(1) : '—', copy: 'AVERAGE MATCH RATING THIS SEASON' },
    {
      type: 'winner',
      eyebrow: 'THE WINNER',
      title: winner?.name || 'AWAITING THE CEREMONY',
      copy: winner ? 'The season ends here. This name enters the record.' : 'Return when the final winner has been revealed.',
      quote: winner ? awardPlayerQuote(winner, totals.find(player => player.id === winner.id)) : ''
    }
  ]

  const current = slides[slide]

  function next() {
    setSlide(currentSlide => Math.min(currentSlide + 1, slides.length - 1))
  }

  function previous() {
    setSlide(currentSlide => Math.max(currentSlide - 1, 0))
  }

  return (
    <section className="award-wrapped" aria-label="Ballon d'Or season recap">
      <AwardGlassDefs />
      <AwardSoundtrack cue="wrapped" />
      <nav className="award-context-nav wrapped-context-nav" aria-label="Ballon d'Or sections">
        <button type="button" onClick={() => onNavigate('awards')}>← AWARD HUB</button>
        <button type="button" onClick={() => onNavigate('award-nominees')}>NOMINEES</button>
        <span aria-current="page">YOUR WRAPPED</span>
      </nav>
      <div
        className="wrapped-progress"
        aria-label={`Slide ${slide + 1} of ${slides.length}`}
        style={{ '--slide-count': slides.length }}
      >
        {slides.map((_, index) => (
          <span key={index} className={index <= slide ? 'active' : ''} />
        ))}
      </div>
      {loadError && <p className="wrapped-load-error" role="alert">{loadError}</p>}
      <div className="wrapped-stage">
        <AnimatePresence mode="wait">
          <motion.article
            key={slide}
            className={`wrapped-slide wrapped-slide-${current.type}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
          >
            <span className="wrapped-eyebrow">{current.eyebrow}</span>
            <h1>{current.title}</h1>
            <p>{current.copy}</p>
            {current.quote && (
              <blockquote className="wrapped-player-quote">
                <span>YOUR PITCH LINE</span>
                <p>{current.quote}</p>
              </blockquote>
            )}
            {current.type === 'contenders' && (
              <div className="wrapped-nominees">
                {nomineePlayers.slice(0, 8).map(player => (
                  <span key={player.id}>{player.name}</span>
                ))}
              </div>
            )}
          </motion.article>
        </AnimatePresence>
      </div>
      <div className="wrapped-controls">
        <button type="button" onClick={previous} disabled={slide === 0}>PREVIOUS</button>
        <strong>{String(slide + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}</strong>
        <button type="button" onClick={slide === slides.length - 1 ? () => setSlide(0) : next}>
          {slide === slides.length - 1 ? 'REPLAY' : 'NEXT'}
        </button>
      </div>
    </section>
  )
}
