import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db'

export async function PATCH(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { listId, taskIds } = await request.json()

    if (!listId || !Array.isArray(taskIds)) {
      return NextResponse.json({ error: 'Invalid request data' }, { status: 400 })
    }

    // Find user
    const user = await db.user.findUnique({
      where: { email: session.user.email }
    })

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    // Verify user has access to this list's board
    const list = await db.list.findFirst({
      where: {
        id: listId,
        board: {
          workspace: {
            members: {
              some: {
                userId: user.id
              }
            }
          }
        }
      }
    })

    if (!list) {
      return NextResponse.json({ error: 'List not found or access denied' }, { status: 404 })
    }

    // Update task positions
    const updatePromises = taskIds.map((taskId: string, index: number) =>
      db.task.update({
        where: { id: taskId },
        data: { position: index }
      })
    )

    await Promise.all(updatePromises)

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error reordering tasks:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}