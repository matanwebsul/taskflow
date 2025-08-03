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

    const { boardId, listIds } = await request.json()

    if (!boardId || !Array.isArray(listIds)) {
      return NextResponse.json({ error: 'Invalid request data' }, { status: 400 })
    }

    // Find user
    const user = await db.user.findUnique({
      where: { email: session.user.email }
    })

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    // Verify user has access to this board
    const board = await db.board.findFirst({
      where: {
        id: boardId,
        workspace: {
          members: {
            some: {
              userId: user.id
            }
          }
        }
      }
    })

    if (!board) {
      return NextResponse.json({ error: 'Board not found or access denied' }, { status: 404 })
    }

    // Update list positions
    const updatePromises = listIds.map((listId: string, index: number) =>
      db.list.update({
        where: { id: listId },
        data: { position: index }
      })
    )

    await Promise.all(updatePromises)

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error reordering lists:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}