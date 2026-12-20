import { describe, expect, it } from 'vitest'

import { displayScheduleLabel, routineStatusTag, sortRoutineJobs } from './cron'
import type { RoutineJob } from './types'

const baseJob: RoutineJob = {
  enabled: true,
  job_id: 'j-1',
  name: 'morning-brief',
  next_run_at: new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString(),
  schedule: '30 7 * * *',
  state: 'scheduled'
}

describe('displayScheduleLabel', () => {
  it('humanizes standard 5-field cron expressions', () => {
    expect(displayScheduleLabel('30 7 * * *')).toMatch(/^Daily · 7:30/i)
    expect(displayScheduleLabel('30 22 * * *')).toMatch(/^Daily · (10:30|22:30)/i)
    expect(displayScheduleLabel('0 9 * * 0')).toMatch(/^Sun · 9:00/i)
    expect(displayScheduleLabel('0 9 * * 1-5')).toMatch(/^Weekdays · 9:00/i)
    expect(displayScheduleLabel('*/15 * * * *')).toBe('Every 15 min')
    expect(displayScheduleLabel('0 */2 * * *')).toBe('Every 2 hr')
    expect(displayScheduleLabel('0 13,19 * * *')).toMatch(/^Daily · (1:00|13:00).*, (7:00|19:00)/i)
    expect(displayScheduleLabel('30 9 * * 1,3,5')).toMatch(/^Mon, Wed, Fri · 9:30/i)
  })

  it('falls back cleanly for interval and custom strings', () => {
    expect(displayScheduleLabel('every 60m')).toMatch(/Hourly/i)
    expect(displayScheduleLabel('custom expr', 'Every Tuesday')).toBe('Every Tuesday')
  })
})

describe('routineStatusTag', () => {
  it('stays quiet for healthy scheduled jobs', () => {
    expect(routineStatusTag(baseJob)).toBeNull()
  })

  it('prioritizes Running over other states', () => {
    expect(
      routineStatusTag({
        ...baseJob,
        last_status: 'error',
        live_execution: { id: 'ex-1', status: 'running' }
      })
    ).toMatchObject({ label: 'Running', pulse: true, tone: 'active' })
    expect(routineStatusTag(baseJob, true)).toMatchObject({ label: 'Running', pulse: true, tone: 'active' })
  })

  it('surfaces Failed streak, Delivery failed, Overdue, Cancelled, Paused, and Silent', () => {
    expect(
      routineStatusTag({ ...baseJob, failure_streak: 3, latest_execution: { id: 'e1', status: 'failed' } })
    ).toMatchObject({ label: 'Failed ×3', tone: 'error' })

    expect(
      routineStatusTag({
        ...baseJob,
        latest_execution: { delivery_outcome: 'failed', id: 'e2', status: 'ok' }
      })
    ).toMatchObject({ label: 'Delivery failed', tone: 'warn' })

    expect(
      routineStatusTag({ ...baseJob, next_run_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString() })
    ).toMatchObject({ label: 'Overdue', tone: 'warn' })

    expect(
      routineStatusTag({ ...baseJob, latest_execution: { error: 'stopped', id: 'e3', status: 'cancelled' } })
    ).toMatchObject({ label: 'Cancelled', title: 'stopped', tone: 'muted' })

    expect(routineStatusTag({ ...baseJob, enabled: false, state: 'paused' })).toMatchObject({
      label: 'Paused',
      tone: 'muted'
    })

    expect(routineStatusTag({ ...baseJob, last_run_silent: true })).toMatchObject({
      label: 'Silent',
      tone: 'muted'
    })
  })
})

describe('sortRoutineJobs', () => {
  it('orders Running, Overdue, Failed, soonest upcoming, then Paused', () => {
    const now = Date.now()
    const jobs: RoutineJob[] = [
      { ...baseJob, job_id: 'paused', enabled: false, state: 'paused' },
      { ...baseJob, job_id: 'later', next_run_at: new Date(now + 4 * 3600_000).toISOString() },
      { ...baseJob, job_id: 'failed', latest_execution: { id: 'f1', status: 'failed' } },
      { ...baseJob, job_id: 'soon', next_run_at: new Date(now + 30 * 60_000).toISOString() },
      { ...baseJob, job_id: 'overdue', next_run_at: new Date(now - 2 * 3600_000).toISOString() },
      { ...baseJob, job_id: 'running', live_execution: { id: 'r1', status: 'running' } }
    ]

    expect(sortRoutineJobs(jobs).map(j => j.job_id)).toEqual(['running', 'overdue', 'failed', 'soon', 'later', 'paused'])
  })
})
