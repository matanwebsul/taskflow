import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db'

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const boardId = searchParams.get('boardId')

    if (!boardId) {
      return NextResponse.json({ error: 'Board ID is required' }, { status: 400 })
    }

    // Find user
    const user = await db.user.findUnique({
      where: { email: session.user.email }
    })

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    // Check if user has access to this board through workspace membership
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
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    // Get lists with tasks for this board
    const lists = await db.list.findMany({
      where: {
        boardId: boardId
      },
      include: {
        tasks: {
          orderBy: {
            position: 'asc'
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
        }
      },
      orderBy: {
        position: 'asc'
      }
    })

    return NextResponse.json(lists)
  } catch (error) {
    console.error('Error fetching lists:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { name, boardId } = await request.json()

    if (!name?.trim()) {
      return NextResponse.json({ error: 'List name is required' }, { status: 400 })
    }

    if (!boardId) {
      return NextResponse.json({ error: 'Board ID is required' }, { status: 400 })
    }

    // Find user
    const user = await db.user.findUnique({
      where: { email: session.user.email }
    })

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    // Check if user has access to this board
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
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    // Get the highest position for new list
    const lastList = await db.list.findFirst({
      where: { boardId },
      orderBy: { position: 'desc' }
    })

    const newPosition = lastList ? lastList.position + 1 : 0

    // Create list
    const list = await db.list.create({
      data: {
        name: name.trim(),
        position: newPosition,
        boardId: boardId,
      },
      include: {
        tasks: {
          orderBy: {
            position: 'asc'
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
        }
      }
    })

    return NextResponse.json(list, { status: 201 })
  } catch (error) {
    console.error('Error creating list:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}