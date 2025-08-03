import { NextRequest, NextResponse } from 'next/server'
import { Server as NetServer } from 'http'
import { Server as SocketIOServer } from 'socket.io'

export const config = {
  api: {
    bodyParser: false,
  },
}

let io: SocketIOServer | undefined

export async function GET(req: NextRequest) {
  if (!io) {
    console.log('Initializing Socket.io server...')
    
    // Create HTTP server
    const httpServer = (global as any).httpServer || new NetServer()
    
    // Create Socket.io server
    io = new SocketIOServer(httpServer, {
      path: '/api/socket',
      addTrailingSlash: false,
      cors: {
        origin: process.env.NODE_ENV === 'production' 
          ? process.env.NEXTAUTH_URL 
          : "http://localhost:3000",
        methods: ["GET", "POST"]
      }
    })

    // Store server globally to reuse
    ;(global as any).httpServer = httpServer
    ;(global as any).io = io

    // Socket.io connection handling
    io.on('connection', (socket) => {
      console.log('User connected:', socket.id)

      // Join board room
      socket.on('join-board', (boardId: string) => {
        console.log(`User ${socket.id} joined board ${boardId}`)
        socket.join(`board:${boardId}`)
        
        // Notify others that user joined
        socket.to(`board:${boardId}`).emit('user-joined', {
          userId: socket.id,
          timestamp: new Date().toISOString()
        })
      })

      // Leave board room
      socket.on('leave-board', (boardId: string) => {
        console.log(`User ${socket.id} left board ${boardId}`)
        socket.leave(`board:${boardId}`)
        
        // Notify others that user left
        socket.to(`board:${boardId}`).emit('user-left', {
          userId: socket.id,
          timestamp: new Date().toISOString()
        })
      })

      // Handle task movements
      socket.on('task-moved', (data: {
        boardId: string
        taskId: string
        fromListId: string
        toListId: string
        newPosition: number
        userEmail: string
        taskTitle: string
      }) => {
        console.log('Task moved:', data)
        
        // Broadcast to all users in the board except sender
        socket.to(`board:${data.boardId}`).emit('task-moved', {
          ...data,
          timestamp: new Date().toISOString()
        })
      })

      // Handle task creation
      socket.on('task-created', (data: {
        boardId: string
        listId: string
        task: any
        userEmail: string
      }) => {
        console.log('Task created:', data)
        
        socket.to(`board:${data.boardId}`).emit('task-created', {
          ...data,
          timestamp: new Date().toISOString()
        })
      })

      // Handle list creation
      socket.on('list-created', (data: {
        boardId: string
        list: any
        userEmail: string
      }) => {
        console.log('List created:', data)
        
        socket.to(`board:${data.boardId}`).emit('list-created', {
          ...data,
          timestamp: new Date().toISOString()
        })
      })

      // Handle list reordering
      socket.on('lists-reordered', (data: {
        boardId: string
        listIds: string[]
        userEmail: string
      }) => {
        console.log('Lists reordered:', data)
        
        socket.to(`board:${data.boardId}`).emit('lists-reordered', {
          ...data,
          timestamp: new Date().toISOString()
        })
      })

      // Handle user activity/presence
      socket.on('user-activity', (data: {
        boardId: string
        userEmail: string
        activity: string
        details?: any
      }) => {
        console.log('User activity:', data)
        
        socket.to(`board:${data.boardId}`).emit('user-activity', {
          ...data,
          timestamp: new Date().toISOString()
        })
      })

      // Handle disconnection
      socket.on('disconnect', () => {
        console.log('User disconnected:', socket.id)
      })
    })

    console.log('Socket.io server initialized')
  }

  return NextResponse.json({ success: true, message: 'Socket.io server running' })
}