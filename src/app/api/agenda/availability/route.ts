/**
 * Availability API
 * GET: Returns available time slots for selected admins on a given date/month
 * Updated to support weekly_schedule format with multiple intervals per day
 * Supports isAdmin=true to bypass availability restrictions
 * Uses America/Bogota (UTC-5) timezone for all date operations
 */

import { NextRequest, NextResponse } from 'next/server'
import { pool } from '@/lib/server/db'

interface TimeSlot {
    time: string // HH:MM format
    available: boolean
}

interface TimeInterval {
    start: string
    end: string
}

interface WeeklySchedule {
    [key: string]: TimeInterval[]
}

/**
 * Get current date in Bogota timezone
 */
function getNowInBogota(): Date {
    const now = new Date()
    // Format current time in Bogota timezone to get the date parts
    const bogotaStr = now.toLocaleString('en-US', { timeZone: 'America/Bogota' })
    return new Date(bogotaStr)
}

/**
 * Get today's date string (YYYY-MM-DD) in Bogota timezone
 */
function getTodayInBogota(): string {
    const now = new Date()
    const formatter = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Bogota',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    })
    return formatter.format(now) // Returns YYYY-MM-DD
}

export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url)
        const adminIds = searchParams.get('adminIds')?.split(',') || []
        const date = searchParams.get('date') // YYYY-MM-DD
        const month = searchParams.get('month') // YYYY-MM (for getting available days)
        const isAdmin = searchParams.get('isAdmin') === 'true'

        if (!adminIds.length) {
            return NextResponse.json({ error: 'Admin IDs required' }, { status: 400 })
        }

        if (month) {
            return getAvailableDaysInMonth(adminIds, month, isAdmin)
        } else if (date) {
            return getAvailableTimeSlotsForDate(adminIds, date, isAdmin)
        } else {
            return NextResponse.json({ error: 'Either date or month parameter required' }, { status: 400 })
        }
    } catch (error) {
        console.error('Availability error:', error)
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    }
}

async function getAvailableDaysInMonth(adminIds: string[], month: string, isAdmin: boolean) {
    const [year, monthNum] = month.split('-').map(Number)
    const startDate = new Date(year, monthNum - 1, 1)
    const endDate = new Date(year, monthNum, 0) // Last day of month

    // Use Bogota timezone for "today"
    const todayStr = getTodayInBogota()
    const todayDate = new Date(todayStr + 'T00:00:00')

    if (isAdmin) {
        // Admin: all weekdays (Mon-Fri) from today onwards
        const availableDates: string[] = []
        for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
            if (d < todayDate) continue
            const dayOfWeek = d.getDay() // 0=Sun, 6=Sat
            if (dayOfWeek >= 1 && dayOfWeek <= 5) {
                const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
                availableDates.push(dateStr)
            }
        }
        return NextResponse.json({ availableDays: availableDates })
    }

    // Client: use admin's configured available days
    const configResult = await pool.query(
        `SELECT user_id, available_days, weekly_schedule, timezone, is_enabled
         FROM admin_calendar_config
         WHERE user_id = ANY($1) AND is_enabled = true`,
        [adminIds]
    )

    if (configResult.rows.length === 0) {
        return NextResponse.json({ availableDays: [] })
    }

    const allConfigs = configResult.rows
    let availableDaysIntersection: number[] | null = null

    for (const config of allConfigs) {
        let configAvailableDays: number[] = []

        const weeklySchedule: WeeklySchedule = config.weekly_schedule || {}
        if (Object.keys(weeklySchedule).length > 0) {
            configAvailableDays = Object.keys(weeklySchedule)
                .filter(key => weeklySchedule[key] && weeklySchedule[key].length > 0)
                .map(Number)
        } else if (config.available_days) {
            configAvailableDays = config.available_days
        }

        if (availableDaysIntersection === null) {
            availableDaysIntersection = configAvailableDays
        } else {
            availableDaysIntersection = availableDaysIntersection.filter(d => configAvailableDays.includes(d))
        }
    }

    const availableDates: string[] = []

    for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
        if (d < todayDate) continue

        const dayOfWeek = d.getDay() === 0 ? 7 : d.getDay()

        if ((availableDaysIntersection || []).includes(dayOfWeek)) {
            const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
            availableDates.push(dateStr)
        }
    }

    return NextResponse.json({ availableDays: availableDates })
}

async function getAvailableTimeSlotsForDate(adminIds: string[], date: string, isAdmin: boolean) {
    const timeSlots: TimeSlot[] = []

    if (isAdmin) {
        // Admin: generate full business day slots (07:00 - 20:00)
        for (let hour = 7; hour < 20; hour++) {
            const time = `${hour.toString().padStart(2, '0')}:00`
            timeSlots.push({ time, available: true })
        }
    } else {
        // Client: use admin's configured schedule
        const dateObj = new Date(date + 'T00:00:00')
        const dayOfWeek = dateObj.getDay() === 0 ? 7 : dateObj.getDay()
        const dayKey = dayOfWeek.toString()

        const configResult = await pool.query(
            `SELECT user_id, available_hours, weekly_schedule, timezone
             FROM admin_calendar_config
             WHERE user_id = ANY($1) AND is_enabled = true`,
            [adminIds]
        )

        if (configResult.rows.length === 0) {
            return NextResponse.json({ timeSlots: [] })
        }

        let intersectedIntervals: TimeInterval[] | null = null

        for (const config of configResult.rows) {
            let dayIntervals: TimeInterval[] = []

            const weeklySchedule: WeeklySchedule = config.weekly_schedule || {}
            if (weeklySchedule[dayKey] && weeklySchedule[dayKey].length > 0) {
                dayIntervals = weeklySchedule[dayKey]
            } else if (config.available_hours) {
                dayIntervals = [config.available_hours]
            }

            if (dayIntervals.length === 0) {
                return NextResponse.json({ timeSlots: [] })
            }

            if (intersectedIntervals === null) {
                intersectedIntervals = dayIntervals
            } else {
                intersectedIntervals = intersectIntervalSets(intersectedIntervals, dayIntervals)
            }
        }

        if (!intersectedIntervals || intersectedIntervals.length === 0) {
            return NextResponse.json({ timeSlots: [] })
        }

        for (const interval of intersectedIntervals) {
            const [startHour] = interval.start.split(':').map(Number)
            const [endHour] = interval.end.split(':').map(Number)

            for (let hour = startHour; hour < endHour; hour++) {
                const time = `${hour.toString().padStart(2, '0')}:00`
                if (!timeSlots.find(s => s.time === time)) {
                    timeSlots.push({ time, available: true })
                }
            }
        }
    }

    // Sort by time
    timeSlots.sort((a, b) => a.time.localeCompare(b.time))

    // Check for existing meetings and mark slots as unavailable
    const meetingsResult = await pool.query(
        `SELECT scheduled_time, duration_minutes
         FROM meetings
         WHERE admin_host_id = ANY($1)
           AND scheduled_date = $2
           AND status = 'scheduled'`,
        [adminIds, date]
    )

    // Mark occupied slots
    meetingsResult.rows.forEach((meeting) => {
        const meetingTime = meeting.scheduled_time.substring(0, 5) // HH:MM
        const slot = timeSlots.find((s) => s.time === meetingTime)
        if (slot) {
            slot.available = false
        }
    })

    return NextResponse.json({ timeSlots })
}

/**
 * Find the intersection of two sets of time intervals
 */
function intersectIntervalSets(setA: TimeInterval[], setB: TimeInterval[]): TimeInterval[] {
    const result: TimeInterval[] = []

    for (const a of setA) {
        for (const b of setB) {
            const intersection = intersectIntervals(a, b)
            if (intersection) {
                result.push(intersection)
            }
        }
    }

    return result
}

/**
 * Find the intersection of two time intervals
 */
function intersectIntervals(a: TimeInterval, b: TimeInterval): TimeInterval | null {
    const start = a.start > b.start ? a.start : b.start
    const end = a.end < b.end ? a.end : b.end

    if (start < end) {
        return { start, end }
    }

    return null
}

