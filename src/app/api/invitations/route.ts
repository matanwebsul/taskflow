import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db'
import { randomBytes } from 'crypto'

// Send invitation
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { email, workspaceId, role = 'MEMBER' } = await request.json()

    if (!email || !workspaceId) {
      return NextResponse.json({ error: 'Email and workspace ID are required' }, { status: 400 })
    }

    // Find the inviting user
    const inviter = await db.user.findUnique({
      where: { email: session.user.email }
    })

    if (!inviter) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    // Check if user has permission to invite to this workspace
    const workspaceMember = await db.workspaceMember.findFirst({
      where: {
        userId: inviter.id,
        workspaceId: workspaceId,
        role: { in: ['ADMIN', 'OWNER'] } // Only admins can invite
      }
    })



    
    if (!workspaceMember) {
      return NextResponse.json({ error: 'You do not have permission to invite users to this workspace' }, { status: 403 })
    }

    // Check if user is already a member
    const existingUser = await db.user.findUnique({ where: { email } })
    if (existingUser) {
      const existingMember = await db.workspaceMember.findFirst({
        where: {
          userId: existingUser.id,
          workspaceId: workspaceId
        }
      })
      
      if (existingMember) {
        return NextResponse.json({ error: 'User is already a member of this workspace' }, { status: 400 })
      }
    }

    // Check if invitation already exists
    const existingInvitation = await db.workspaceInvitation.findFirst({
      where: {
        email,
        workspaceId,
        accepted: false
      }
    })

    if (existingInvitation) {
      return NextResponse.json({ error: 'Invitation already sent to this email' }, { status: 400 })
    }

    // Generate unique token
    const token = randomBytes(32).toString('hex')
    const expiresAt = new Date()
    expiresAt.setDate(expiresAt.getDate() + 7) // Expires in 7 days

    // Create invitation
    const invitation = await db.workspaceInvitation.create({
      data: {
        email,
        workspaceId,
        token,
        role,
        invitedBy: inviter.id,
        expiresAt
      },
      include: {
        workspace: {
          select: {
            name: true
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

    // TODO: Send email notification here
    console.log(`Invitation created for ${email} to join workspace ${invitation.workspace.name}`)
    console.log(`Invitation link: ${process.env.NEXTAUTH_URL}/invite/${token}`)

    return NextResponse.json({
      message: 'Invitation sent successfully',
      invitation: {
        id: invitation.id,
        email: invitation.email,
        role: invitation.role,
        createdAt: invitation.createdAt,
        expiresAt: invitation.expiresAt
      }
    }, { status: 201 })

  } catch (error) {
    console.error('Error creating invitation:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// Get workspace invitations
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const workspaceId = searchParams.get('workspaceId')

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

    // Get invitations for this workspace
    const invitations = await db.workspaceInvitation.findMany({
      where: {
        workspaceId,
        accepted: false,
        expiresAt: {
          gt: new Date() // Not expired
        }
      },
      include: {
        inviter: {
          select: {
            name: true,
            email: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    })

    return NextResponse.json(invitations)

  } catch (error) {
    console.error('Error fetching invitations:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}