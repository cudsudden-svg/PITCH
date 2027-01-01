
import { useEffect, useState } from 'react'
import { MotionConfig } from 'framer-motion'
import './App.css'
import { supabase, supabaseConfigError } from './supabase'

import HomePage from './pages/HomePage'
import BallonDorPage from './pages/BallonDorPage'
import AwardNomineesPage from './pages/AwardNomineesPage'
import AwardWrappedPage from './pages/AwardWrappedPage'
import { getAwardSchedule } from './utils/awardSchedule'
import PlayersPage from './pages/PlayersPage'
import MatchesPage from './pages/MatchesPage'
import RankingsPage from './pages/RankingsPage'
import PlayerProfilePage from './pages/PlayerProfilePage'
import AdminPage from './pages/AdminPage'
import PlayerCardsPage from './pages/PlayerCardsPage'

const identityStorageKey = 'pitch-player-id'
const themeStorageKey = 'pitch-theme'

export default function App() {
  const [page, setPage] = useState('home')
  const [awardSchedule, setAwardSchedule] = useState(() => getAwardSchedule())
  const [theme, setTheme] = useState(
    () => window.localStorage.getItem(themeStorageKey) === 'dark' ? 'dark' : 'light'
  )
  const [selectedPlayerId, setSelectedPlayerId] = useState(null)
  const [profilePlayerId, setProfilePlayerId] = useState(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [players, setPlayers] = useState([])
  const [playersLoading, setPlayersLoading] = useState(Boolean(supabase))
  const [playersError, setPlayersError] = useState(supabaseConfigError)
  const [playerRefreshCount, setPlayerRefreshCount] = useState(0)
  const [identityOpen, setIdentityOpen] = useState(
    () => !window.localStorage.getItem(identityStorageKey)
  )

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    window.localStorage.setItem(themeStorageKey, theme)
  }, [theme])

  useEffect(() => {
    const timer = window.setInterval(() => {
      const nextSchedule = getAwardSchedule()
      setAwardSchedule(currentSchedule =>
        currentSchedule.edition === nextSchedule.edition &&
        currentSchedule.isAwardPeriod === nextSchedule.isAwardPeriod
          ? currentSchedule
          : nextSchedule
      )
      if (
        !nextSchedule.isAwardPeriod &&
        ['awards', 'award-nominees', 'award-wrapped'].includes(page)
      ) {
        setPage('home')
      }
    }, 1000)
    return () => window.clearInterval(timer)
  }, [page])

  useEffect(() => {
    if (!supabase) return

    let active = true

    async function loadPlayers() {
      setPlayersLoading(true)
      try {
        const { data, error } = await supabase
          .from('players')
          .select('id, name, shirt_number, position, is_active')
          .eq('is_active', true)
          .order('shirt_number', { ascending: true })

        if (error) throw error
        if (!active) return

        const activePlayers = data || []
        setPlayers(activePlayers)
        setPlayersError('')

        const savedPlayerId = window.localStorage.getItem(identityStorageKey)
        if (savedPlayerId && !activePlayers.some(player => player.id === savedPlayerId)) {
          window.localStorage.removeItem(identityStorageKey)
          setSelectedPlayerId(null)
          setIdentityOpen(true)
        } else if (savedPlayerId) {
          setSelectedPlayerId(savedPlayerId)
        } else {
          setSelectedPlayerId(null)
          setIdentityOpen(true)
        }
      } catch (loadError) {
        if (active) {
          setPlayersError(
            typeof loadError?.message === 'string'
              ? loadError.message
              : 'Could not load players.'
          )
        }
      } finally {
        if (active) setPlayersLoading(false)
      }
    }

    loadPlayers()

    return () => {
      active = false
    }
  }, [playerRefreshCount])

  function navigate(destination) {
    if (
      ['awards', 'award-nominees', 'award-wrapped'].includes(destination) &&
      !getAwardSchedule().isAwardPeriod
    ) {
      setPage('home')
      return
    }
    setPage(destination)
    setSettingsOpen(false)
    if (destination === 'home') {
      setPlayerRefreshCount(count => count + 1)
    }
  }

  function choosePlayer(playerId) {
    window.localStorage.setItem(identityStorageKey, playerId)
    setSelectedPlayerId(playerId)
    setIdentityOpen(false)
  }

  function openPlayer(playerId) {
    setProfilePlayerId(playerId)
    navigate('player')
  }

  const selectedPlayer = players.find(player => player.id === selectedPlayerId) || null

  return (
    <MotionConfig reducedMotion="user">
    <main className="site" data-theme={theme}>
      <div className="frame">
        <header className="header">
          <div className="menu-icon">
            <span />
            <span />
            <span />
          </div>

          <a className="logo" href="#" onClick={(e) => {
            e.preventDefault()
            navigate('home')
          }}>
            PITCH<span>.</span>
          </a>

          <nav>
            <button
              className={page === 'home' ? 'active' : ''}
              aria-current={page === 'home' ? 'page' : undefined}
              onClick={() => navigate('home')}
            >
              Home
            </button>
            <button
              className={page === 'players' || page === 'player' ? 'active' : ''}
              aria-current={page === 'players' || page === 'player' ? 'page' : undefined}
              onClick={() => navigate('players')}
            >
              Players
            </button>
            <button
              className={page === 'matches' ? 'active' : ''}
              aria-current={page === 'matches' ? 'page' : undefined}
              onClick={() => navigate('matches')}
            >
              Matches
            </button>
            <button
              className={page === 'rankings' ? 'active' : ''}
              aria-current={page === 'rankings' ? 'page' : undefined}
              onClick={() => navigate('rankings')}
            >
              Rankings
            </button>
            <button
              className={page === 'cards' ? 'active' : ''}
              aria-current={page === 'cards' ? 'page' : undefined}
              onClick={() => navigate('cards')}
            >
              FIFA Cards
            </button>
            {awardSchedule.isAwardPeriod && (
              <button
                className={['awards', 'award-nominees', 'award-wrapped'].includes(page) ? 'active' : ''}
                aria-current={['awards', 'award-nominees', 'award-wrapped'].includes(page) ? 'page' : undefined}
                onClick={() => navigate('awards')}
              >
                BALLON D’OR
              </button>
            )}
          </nav>

          <button
            type="button"
            className="identity-trigger"
            onClick={() => setIdentityOpen(true)}
            aria-label={selectedPlayer ? `Playing as ${selectedPlayer.name}. Change player` : 'Choose player'}
          >
            {selectedPlayer ? `#${selectedPlayer.shirt_number ?? '—'} ${selectedPlayer.name}` : 'CHOOSE PLAYER'}
          </button>

          <div className="settings-container">
            <button
              className="settings-trigger"
              onClick={() => setSettingsOpen(!settingsOpen)}
              aria-label="Settings"
            >
              ⚙
            </button>

            {settingsOpen && (
              <div className="settings-dropdown">
                <span className="settings-menu-label">CONTROL CENTRE</span>
                <button onClick={() => navigate('admin')}>
                  <strong>ADMIN PANEL</strong>
                  <span>Manage players and data</span>
                </button>
                <button onClick={() => navigate('settings')}>
                  <strong>SETTINGS</strong>
                  <span>Website preferences</span>
                </button>
              </div>
            )}
          </div>

          <span className="season-label">SEASON 01 / 2026</span>
        </header>

        {page === 'home' && <HomePage onNavigate={navigate} />}
        {page === 'awards' && <BallonDorPage onNavigate={navigate} />}
        {page === 'award-nominees' && (
          <AwardNomineesPage
            onNavigate={navigate}
            selectedPlayerId={selectedPlayerId}
            onChoosePlayer={() => setIdentityOpen(true)}
          />
        )}
        {page === 'award-wrapped' && (
          <AwardWrappedPage onNavigate={navigate} selectedPlayerId={selectedPlayerId} />
        )}
        {page === 'players' && (
          <PlayersPage
            onBack={() => navigate('home')}
            onSelectPlayer={openPlayer}
          />
        )}
        {page === 'player' && (
          <PlayerProfilePage
            playerId={profilePlayerId}
            onBack={() => navigate('players')}
          />
        )}
        {page === 'matches' && (
          <MatchesPage
            onBack={() => navigate('home')}
            onNavigate={navigate}
            selectedPlayer={selectedPlayer}
            onChoosePlayer={() => setIdentityOpen(true)}
          />
        )}
        {page === 'rankings' && (
          <RankingsPage
            onBack={() => navigate('home')}
            onNavigate={navigate}
            onSelectPlayer={openPlayer}
          />
        )}

        {page === 'admin' && (
          <AdminPage onBack={() => navigate('home')} />
        )}

        {page === 'cards' && (
          <PlayerCardsPage
            selectedPlayerId={selectedPlayerId}
            onNavigate={navigate}
          />
        )}

        {page === 'settings' && (
          <section className="inner-page">
            <span className="inner-label">PITCH / CONTROL CENTRE</span>
            <h1>SETTINGS</h1>
            <p>Website preferences and account settings.</p>
            <section className="theme-setting" aria-labelledby="theme-setting-title">
              <div>
                <span className="inner-label">APPEARANCE</span>
                <h2 id="theme-setting-title">COLOR THEME</h2>
                <p>Choose the look that works best for you. Your preference is saved on this device.</p>
              </div>
              <button
                type="button"
                className={`theme-toggle${theme === 'dark' ? ' is-dark' : ''}`}
                aria-pressed={theme === 'dark'}
                onClick={() => setTheme(current => current === 'light' ? 'dark' : 'light')}
              >
                <span className="theme-toggle-indicator" aria-hidden="true" />
                <span>{theme === 'dark' ? 'Dark theme' : 'Light theme'}</span>
                <span className="theme-toggle-state">{theme === 'dark' ? 'ON' : 'OFF'}</span>
              </button>
            </section>
            <button onClick={() => navigate('home')}>← BACK HOME</button>
          </section>
        )}

        {identityOpen && (
          <div className="identity-overlay">
            <section
              className="identity-dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby="identity-title"
            >
              <span className="identity-eyebrow">PITCH / PLAYER IDENTIFICATION</span>
              <h1 id="identity-title">WHO ARE YOU?</h1>
              <p>Choose your player so match results and performances are yours, not the whole squad’s.</p>

              {playersLoading ? (
                <p className="identity-status">Loading players…</p>
              ) : playersError ? (
                <p className="identity-status identity-error" role="alert">{playersError}</p>
              ) : players.length === 0 ? (
                <>
                  <p className="identity-status">No active players are registered yet. Ask an admin to add the squad.</p>
                  <button
                    type="button"
                    className="identity-admin-link"
                    onClick={() => {
                      setIdentityOpen(false)
                      navigate('admin')
                    }}
                  >
                    OPEN ADMIN PANEL <span>↗</span>
                  </button>
                </>
              ) : (
                <div className="identity-player-list">
                  {players.map(player => (
                    <button
                      type="button"
                      key={player.id}
                      className="identity-player"
                      onClick={() => choosePlayer(player.id)}
                    >
                      <span className="identity-shirt-number">{player.shirt_number ?? '—'}</span>
                      <span>
                        <strong>{player.name}</strong>
                        <small>{player.position || 'Player'}</small>
                      </span>
                      <span className="identity-select-mark">↗</span>
                    </button>
                  ))}
                </div>
              )}

              {selectedPlayer && (
                <button
                  type="button"
                  className="identity-cancel"
                  onClick={() => setIdentityOpen(false)}
                >
                  KEEP PLAYING AS {selectedPlayer.name.toUpperCase()}
                </button>
              )}
              {playersError && (
                <button
                  type="button"
                  className="identity-cancel"
                  onClick={() => setIdentityOpen(false)}
                >
                  CONTINUE WITHOUT PLAYER
                </button>
              )}
            </section>
          </div>
        )}
      </div>

      <footer className="outside-footer">
        <span>PITCH. © 2026</span>
        <span>THE GAME NEVER LIES.</span>
      </footer>
    </main>
    </MotionConfig>
  )
}
