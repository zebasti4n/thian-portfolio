/**
 * Individual Meeting API
 * DELETE: Cancel a meeting and remove from Office 365
 */

import { NextRequest, NextResponse } from 'next/server'
import { getUserFromRequest } from '@/lib/supabase/server'
import { pool } from '@/lib/server/db'
import { deleteCalendarEvent } from '@/lib/office365'

export async function DELETE(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const user = await getUserFromRequest()

        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        const meetingId = params.id

        // Get meeting details
        const meetingResult = await pool.query(
            'SELECT * FROM meetings WHERE id = $1',
            [meetingId]
        )

        if (meetingResult.rows.length === 0) {
            return NextResponse.json({ error: 'Meeting not found' }, { status: 404 })
        }

        const meeting = meetingResult.rows[0]

        // Delete from Office 365 if event ID exists
        if (meeting.office365_event_id && meeting.admin_host_id) {
            try {
                await deleteCalendarEvent(meeting.admin_host_id, meeting.office365_event_id)
            } catch (error) {
                console.error('Failed to delete Office 365 event:', error)
                // Continue anyway - update DB even if O365 deletion fails
            }
        }

        // Update status to cancelled instead of deleting
        await pool.query(
            `UPDATE meetings
             SET status = 'cancelled',
                 updated_at = NOW()
             WHERE id = $1`,
            [meetingId]
        )

        return NextResponse.json({ success: true })
    } catch (error) {
        console.error('Cancel meeting error:', error)
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    }
}
