import { describe, expect, it } from 'vitest'
import { daysUntil, deadlineLabel, fileUrl, initials, pluralize, timeAgo } from './format'
import { assistanceLabel, label } from './constants'

const isoDay = (offset) => {
  const d = new Date()
  d.setDate(d.getDate() + offset)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

describe('format helpers', () => {
  it('builds initials from the first two words', () => {
    expect(initials('Aarav Mehta')).toBe('AM')
    expect(initials('  priya  ')).toBe('P')
    expect(initials('')).toBe('?')
  })

  it('counts days to a deadline and words them', () => {
    expect(daysUntil(isoDay(0))).toBe(0)
    expect(daysUntil(isoDay(3))).toBe(3)
    expect(deadlineLabel(isoDay(0))).toBe('Due today')
    expect(deadlineLabel(isoDay(1))).toBe('Due tomorrow')
    expect(deadlineLabel(isoDay(5))).toBe('Due in 5 days')
    expect(deadlineLabel(isoDay(-1))).toBe('1 day overdue')
    expect(deadlineLabel(isoDay(-4))).toBe('4 days overdue')
    expect(deadlineLabel(null)).toBe('No deadline')
  })

  it('describes recent times relatively', () => {
    expect(timeAgo(new Date().toISOString())).toBe('just now')
    expect(timeAgo(new Date(Date.now() - 3 * 3600 * 1000).toISOString())).toMatch(/3 hours ago/)
    expect(timeAgo(null)).toBe('')
  })

  it('pluralizes', () => {
    expect(pluralize(1, 'student')).toBe('1 student')
    expect(pluralize(2, 'student')).toBe('2 students')
  })

  it('points uploaded files at the API host and leaves other links alone', () => {
    expect(fileUrl('/api/files/a.png')).toMatch(/\/api\/files\/a\.png$/)
    expect(fileUrl('/api/files/a.png')).toMatch(/^https?:\/\//)
    expect(fileUrl('https://example.com/x')).toBe('https://example.com/x')
    expect(fileUrl(null)).toBeNull()
  })
})

describe('labels', () => {
  it('turns enum names into readable text', () => {
    expect(label('IN_PROGRESS')).toBe('In progress')
    expect(label('OPEN')).toBe('Open')
    expect(label(undefined)).toBe('')
    expect(assistanceLabel('UI_UX_ASSISTANCE')).toBe('UI/UX assistance')
  })
})
