const NAIROBI_OFFSET_MS = 3 * 60 * 60 * 1000
const FINAL_COUNTDOWN_MS = 30 * 60 * 1000

export function getAwardSchedule(now = Date.now()) {
  const nairobi = new Date(now + NAIROBI_OFFSET_MS)
  const year = nairobi.getUTCFullYear()
  const month = nairobi.getUTCMonth()
  const day = nairobi.getUTCDate()
  const edition = month === 0 ? year - 1 : year
  const isAwardPeriod = (month === 11 && day >= 25) || (month === 0 && day <= 30)

  return { edition: String(edition), isAwardPeriod }
}

export function getAwardDeadline(edition) {
  return Date.UTC(Number(edition) + 1, 0, 1) - NAIROBI_OFFSET_MS
}

export function getBallotCloseTime(edition) {
  return getAwardDeadline(edition) - FINAL_COUNTDOWN_MS
}

export function getAwardCountdown(now = Date.now(), edition = getAwardSchedule(now).edition) {
  return Math.max(0, getAwardDeadline(edition) - now)
}

export function isBallotClosed(now = Date.now(), edition = getAwardSchedule(now).edition) {
  return now >= getBallotCloseTime(edition)
}
