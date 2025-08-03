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
    const workspaceId = searchParams.get('workspaceId')
    const boardId = searchParams.get('boardId')

    // Find user
    const user = await db.user.findUnique({
      where: { email: session.user.email }
    })

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    // Handle single board request
    if (boardId) {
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
        },
        include: {
          workspace: {
            select: {
              id: true,
              name: true
            }
          }
        }
      })

      if (!board) {
        return NextResponse.json({ error: 'Board not found' }, { status: 404 })
      }

      return NextResponse.json(board)
    }

    // Handle workspace boards request (existing logic)
    if (!workspaceId) {
      return NextResponse.json({ error: 'Workspace ID is required' }, { status: 400 })
    }

    // Check if user has access to this workspace
    const workspaceMember = await db.workspaceMember.findFirst({
      where: {
        userId: user.id,
        workspaceId: workspaceId
      }
    })

    if (!workspaceMember) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    // Get boards for this workspace
    const boards = await db.board.findMany({
      where: {
        workspaceId: workspaceId
      },
      include: {
        _count: {
          select: {
            lists: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    })

    return NextResponse.json(boards)
  } catch (error) {
    console.error('Error fetching boards:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { name, description, color, workspaceId } = await request.json()

    if (!name?.trim()) {
      return NextResponse.json({ error: 'Board name is required' }, { status: 400 })
    }

    if (!workspaceId) {
      return NextResponse.json({ error: 'Workspace ID is required' }, { status: 400 })
    }

    // Find user
    const user = await db.user.findUnique({
      where: { email: session.user.email }
    })

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    // Check if user has access to this workspace
    const workspaceMember = await db.workspaceMember.findFirst({
      where: {
        userId: user.id,
        workspaceId: workspaceId
      }
    })

    if (!workspaceMember) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    // Create board
    const board = await db.board.create({
      data: {
        name: name.trim(),
        description: description?.trim() || null,
        color: color || '#3b82f6',
        workspaceId: workspaceId,
        creatorId: user.id,
      },
      include: {
        _count: {
          select: {
            lists: true
          }
        }
      }
    })

    return NextResponse.json(board, { status: 201 })
  } catch (error) {
    console.error('Error creating board:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}