import { day } from './http.js'

const clocks = new Map()
export function localTime(at, zone) {
  if (!clocks.has(zone)) clocks.set(zone, new Intl.DateTimeFormat('en-CA', {
    timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23'
  }))
  const parts = Object.fromEntries(clocks.get(zone).formatToParts(new Date(at)).map(p => [p.type, p.value]))
  return { local_day: [parts.year, parts.month, parts.day].join('-'), local_hour: Number(parts.hour) }
}

export function shift(date, offset) {
  return new Date(Date.parse(date) + offset * day).toISOString().slice(0, 10)
}
