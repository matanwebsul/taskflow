import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db'

export async function DELETE(
  request: NextRequest,
  { params }: { params: { listId: string } }
) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const listId = params.listId

    if (!listId) {
      return NextResponse.json({ error: 'List ID is required' }, { status: 400 })
    }

    // Find user
    const user = await db.user.findUnique({
      where: { email: session.user.email }
    })

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    // Verify user has access to this list
    const existingList = await db.list.findFirst({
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

    if (!existingList) {
      return NextResponse.json({ error: 'List not found or access denied' }, { status: 404 })
    }

    // Delete the list (this will cascade delete all tasks in the list)
    await db.list.delete({
      where: { id: listId }
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting list:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}