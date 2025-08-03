import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db'

// Get invitation details
export async function GET(
  request: NextRequest,
  { params }: { params: { token: string } }
) {
  try {
    const token = params.token

    if (!token) {
      return NextResponse.json({ error: 'Token is required' }, { status: 400 })
    }

    // Find invitation
    const invitation = await db.workspaceInvitation.findUnique({
      where: { token },
      include: {
        workspace: {
          select: {
            id: true,
            name: true,
            description: true
          }
        },
        inviter: {
          select: {
            name: true,
            email: true
          }
        }
      }
    })

    if (!invitation) {
      return NextResponse.json({ error: 'Invalid invitation token' }, { status: 404 })
    }

    if (invitation.accepted) {
      return NextResponse.json({ error: 'Invitation has already been accepted' }, { status: 400 })
    }

    if (invitation.expiresAt < new Date()) {
      return NextResponse.json({ error: 'Invitation has expired' }, { status: 400 })
    }

    return NextResponse.json({
      invitation: {
        id: invitation.id,
        email: invitation.email,
        role: invitation.role,
        workspace: invitation.workspace,
        inviter: invitation.inviter,
        createdAt: invitation.createdAt,
        expiresAt: invitation.expiresAt
      }
    })

  } catch (error) {
    console.error('Error fetching invitation:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// Accept invitation
export async function POST(
  request: NextRequest,
  { params }: { params: { token: string } }
) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'You must be logged in to accept an invitation' }, { status: 401 })
    }

    const token = params.token

    if (!token) {
      return NextResponse.json({ error: 'Token is required' }, { status: 400 })
    }

    // Find invitation
    const invitation = await db.workspaceInvitation.findUnique({
      where: { token },
      include: {
        workspace: true
      }
    })

    if (!invitation) {
      return NextResponse.json({ error: 'Invalid invitation token' }, { status: 404 })
    }

    if (invitation.accepted) {
      return NextResponse.json({ error: 'Invitation has already been accepted' }, { status: 400 })
    }

    if (invitation.expiresAt < new Date()) {
      return NextResponse.json({ error: 'Invitation has expired' }, { status: 400 })
    }

    // Check if the logged-in user's email matches the invitation email
    if (session.user.email !== invitation.email) {
      return NextResponse.json({ 
        error: 'This invitation was sent to a different email address. Please log in with the correct account.' 
      }, { status: 400 })
    }

    // Find the user
    const user = await db.user.findUnique({
      where: { email: session.user.email }
    })

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    // Check if user is already a member
    const existingMember = await db.workspaceMember.findFirst({
      where: {
        userId: user.id,
        workspaceId: invitation.workspaceId
      }
    })

    if (existingMember) {
      // Mark invitation as accepted even if already a member
      await db.workspaceInvitation.update({
        where: { id: invitation.id },
        data: { accepted: true }
      })
      
      return NextResponse.json({ 
        message: 'You are already a member of this workspace',
        workspaceId: invitation.workspaceId
      })
    }

    // Add user to workspace and mark invitation as accepted
    await db.$transaction([
      db.workspaceMember.create({
        data: {
          userId: user.id,
          workspaceId: invitation.workspaceId,
          role: invitation.role
        }
      }),
      db.workspaceInvitation.update({
        where: { id: invitation.id },
        data: { accepted: true }
      })
    ])

    return NextResponse.json({
      message: 'Successfully joined workspace',
      workspace: {
        id: invitation.workspace.id,
        name: invitation.workspace.name
      }
    }, { status: 200 })

  } catch (error) {
    console.error('Error accepting invitation:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}