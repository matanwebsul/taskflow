import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db'

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { title, description, listId } = await request.json()

    if (!title?.trim()) {
      return NextResponse.json({ error: 'Task title is required' }, { status: 400 })
    }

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

    // Check if user has access to this list through workspace membership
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
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    // Get the highest position for new task
    const lastTask = await db.task.findFirst({
      where: { listId },
      orderBy: { position: 'desc' }
    })

    const newPosition = lastTask ? lastTask.position + 1 : 0

    // Create task
    const task = await db.task.create({
      data: {
        title: title.trim(),
        description: description?.trim() || null,
        position: newPosition,
        listId: listId,
      },
      include: {
        assignee: {
          select: {
            id: true,
            name: true,
            email: true,
            avatar: true
          }
        }
      }
    })

    return NextResponse.json(task, { status: 201 })
  } catch (error) {
    console.error('Error creating task:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}