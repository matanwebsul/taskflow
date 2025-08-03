import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db'

export async function PATCH(
  request: NextRequest,
  { params }: { params: { taskId: string } }
) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { listId, title, description } = await request.json()
    const taskId = params.taskId

    if (!taskId) {
      return NextResponse.json({ error: 'Task ID is required' }, { status: 400 })
    }

    // Find user
    const user = await db.user.findUnique({
      where: { email: session.user.email }
    })

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    // Verify user has access to this task
    const existingTask = await db.task.findFirst({
      where: {
        id: taskId,
        list: {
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
      }
    })

    if (!existingTask) {
      return NextResponse.json({ error: 'Task not found or access denied' }, { status: 404 })
    }

    // If moving to a different list, verify the new list exists and user has access
    if (listId && listId !== existingTask.listId) {
      const newList = await db.list.findFirst({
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

      if (!newList) {
        return NextResponse.json({ error: 'Target list not found or access denied' }, { status: 404 })
      }

      // Get the highest position in the new list
      const highestPosition = await db.task.findFirst({
        where: { listId: listId },
        orderBy: { position: 'desc' },
        select: { position: true }
      })

      const newPosition = (highestPosition?.position || 0) + 1

      // Update task with new list and position
      const updatedTask = await db.task.update({
        where: { id: taskId },
        data: {
          listId: listId,
          position: newPosition,
          ...(title !== undefined && { title }),
          ...(description !== undefined && { description })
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

      return NextResponse.json(updatedTask)
    }

    // Update task without changing list
    const updatedTask = await db.task.update({
      where: { id: taskId },
      data: {
        ...(title !== undefined && { title }),
        ...(description !== undefined && { description })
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

    return NextResponse.json(updatedTask)
  } catch (error) {
    console.error('Error updating task:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { taskId: string } }
) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const taskId = params.taskId

    if (!taskId) {
      return NextResponse.json({ error: 'Task ID is required' }, { status: 400 })
    }

    // Find user
    const user = await db.user.findUnique({
      where: { email: session.user.email }
    })

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    // Verify user has access to this task
    const existingTask = await db.task.findFirst({
      where: {
        id: taskId,
        list: {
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
      }
    })

    if (!existingTask) {
      return NextResponse.json({ error: 'Task not found or access denied' }, { status: 404 })
    }

    // Delete the task
    await db.task.delete({
      where: { id: taskId }
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting task:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}