import { motion } from 'framer-motion'
import AwardSoundtrack from '../components/AwardSoundtrack'
import AwardGlassDefs from '../components/AwardGlassDefs'
import { getAwardSchedule } from '../utils/awardSchedule'
import '../styles/awards.css'

const sections = [
  {
    number: '01',
    title: 'NOMINEES',
    description: 'Cast or change your one ballot',
    destination: 'award-nominees'
  },
  {
    number: '02',
    title: 'DEBATE ROOM',
    description: 'Explore the season in context',
    destination: 'matches'
  },
  {
    number: '03',
    title: 'HALL OF FAME',
    description: 'Revisit the award archive',
    destination: 'cards'
  },
  {
    number: '04',
    title: 'ANNUAL WRAPPED',
    description: 'Your season, told in numbers',
    destination: 'award-wrapped'
  }
]

export default function BallonDorPage({ onNavigate }) {
  const edition = getAwardSchedule().edition

  return (
    <section className="awards-home" aria-label="Ballon d'Or award hub">
      <AwardGlassDefs />
      <div className="awards-ambient" aria-hidden="true" />
      <AwardSoundtrack cue="hub" />
      <motion.div
        className="awards-hero"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="awards-copy">
          <div className="award-season">
            <span>OFFICIAL AWARD EDITION</span>
            <strong>{edition}</strong>
          </div>
          <p className="award-kicker">PITCH PRESENTS</p>
          <h1>BALLON<span>D’OR</span></h1>
          <p className="award-description">
            A season of football, measured in moments. Meet the nominees and follow the race to the award.
          </p>
          <div className="award-actions">
            <button type="button" onClick={() => onNavigate('award-nominees')}>
              VIEW THE NOMINEES <span aria-hidden="true">↗</span>
            </button>
            <button type="button" className="secondary" onClick={() => onNavigate('award-wrapped')}>
              OPEN YOUR WRAPPED
            </button>
          </div>
          <div className="award-status">
            <span className="status-dot" aria-hidden="true" />
            <div>
              <small>THE {edition} EDITION</small>
              <strong>SEASON IN PROGRESS</strong>
            </div>
          </div>
        </div>

        <div className="award-trophy-stage" aria-label="Ballon d'Or trophy presentation">
          <div className="trophy-glow" aria-hidden="true" />
          <div className="trophy" aria-hidden="true">
            <div className="trophy-crown">
              <div className="trophy-ball" />
              <div className="trophy-neck" />
            </div>
            <div className="trophy-plinth">
              <span>PITCH</span>
              <small>DU PRIX</small>
            </div>
          </div>
          <div className="trophy-shadow" aria-hidden="true" />
          <span className="trophy-caption">THE SEASON’S HIGHEST HONOUR</span>
        </div>
      </motion.div>

      <section className="awards-feature" aria-labelledby="award-sections-title">
        <div className="feature-header">
          <div>
            <span>FOLLOW THE AWARD</span>
            <h2 id="award-sections-title">Every chapter of the season.</h2>
          </div>
          <span className="feature-edition">{String(edition).slice(-2)} / PITCH AWARDS</span>
        </div>
        <nav className="awards-section-list" aria-label="Ballon d'Or sections">
          {sections.map(section => (
            <button
              type="button"
              key={section.number}
              onClick={() => onNavigate(section.destination)}
            >
              <span className="section-number">{section.number}</span>
              <strong>{section.title}</strong>
              <small>{section.description}</small>
              <span className="section-arrow" aria-hidden="true">↗</span>
            </button>
          ))}
        </nav>
      </section>

      <div className="award-footer-line">
        <span>01 / OFFICIAL AWARDS</span>
        <span>DISCIPLINE · EXCELLENCE · LEGACY</span>
      </div>
    </section>
  )
}
