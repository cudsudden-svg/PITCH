const quoteLines = [
  ({ name, goals, assists }) =>
    `“${name} finished with ${goals} ${goals === 1 ? 'goal' : 'goals'} and ${assists} ${assists === 1 ? 'assist' : 'assists'}. The defenders have requested a quieter fixture list.”`,
  ({ name, appearances }) =>
    `“${name} made ${appearances} ${appearances === 1 ? 'appearance' : 'appearances'}. Even the calendar knows when matchday is.”`,
  ({ name, assists }) =>
    `“${name} delivered ${assists} ${assists === 1 ? 'assist' : 'assists'}. Teammates have started asking for the same service off the pitch.”`,
  ({ name, ratingLine }) =>
    `“${name} ${ratingLine}. The spreadsheet is trying not to look impressed.”`,
  ({ name, saves }) =>
    `“${name} made ${saves} ${saves === 1 ? 'save' : 'saves'}. The goalposts are considering a thank-you card.”`,
  ({ name, goals, appearances }) =>
    `“${name} scored ${goals} ${goals === 1 ? 'goal' : 'goals'} in ${appearances} ${appearances === 1 ? 'appearance' : 'appearances'}. Defenders are calling it a scheduling problem.”`
]

export default function awardPlayerQuote(player, stats = {}) {
  if (!player) return ''

  const name = player.name || 'This player'
  const goals = Number(stats.goals) || 0
  const assists = Number(stats.assists) || 0
  const appearances = Number(stats.appearances) || 0
  const saves = Number(stats.saves) || 0
  const ratingTotal = Number(stats.ratingTotal) || 0
  const ratedAppearances = Number(stats.ratedAppearances) || 0
  const rating = Number(stats.averageRating) || (
    ratedAppearances ? ratingTotal / ratedAppearances : 0
  )
  const ratingLine = rating
    ? `posted an average rating of ${rating.toFixed(1)}`
    : 'left the rating column blank'

  const profileKey = String(player.id || `${name}-${player.shirt_number || ''}`)
  const seed = Array.from(profileKey).reduce(
    (value, character) => (value * 31 + character.charCodeAt(0)) >>> 0,
    7
  )

  return quoteLines[seed % quoteLines.length]({
    name,
    goals,
    assists,
    appearances,
    saves,
    ratingLine
  })
}
