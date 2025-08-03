import { useEffect, useRef, useState } from 'react'
import { io, Socket } from 'socket.io-client'

interface UseSocketProps {
  boardId?: string
  userEmail?: string
  enabled?: boolean
}

interface SocketEvents {
  'user-joined': (data: { userId: string; timestamp: string }) => void
  'user-left': (data: { userId: string; timestamp: string }) => void
  'task-moved': (data: {
    boardId: string
    taskId: string
    fromListId: string
    toListId: string
    newPosition: number
    userEmail: string
    taskTitle: string
    timestamp: string
  }) => void
  'task-created': (data: {
    boardId: string
    listId: string
    task: any
    userEmail: string
    timestamp: string
  }) => void
  'list-created': (data: {
    boardId: string
    list: any
    userEmail: string
    timestamp: string
  }) => void
  'lists-reordered': (data: {
    boardId: string
    listIds: string[]
    userEmail: string
    timestamp: string
  }) => void
  'user-activity': (data: {
    boardId: string
    userEmail: string
    activity: string
    details?: any
    timestamp: string
  }) => void
}

export function useSocket({ boardId, userEmail, enabled = true }: UseSocketProps) {
  const socketRef = useRef<Socket | null>(null)
  const [isConnected, setIsConnected] = useState(false)
  const [connectedUsers, setConnectedUsers] = useState<string[]>([])
  const [recentActivity, setRecentActivity] = useState<Array<{
    id: string
    userEmail: string
    activity: string
    timestamp: string
    details?: any
  }>>([])

  useEffect(() => {
    if (!enabled || !boardId || !userEmail) {
      return
    }

    // Initialize socket connection
    const initSocket = async () => {
      try {
        // Initialize the server first
        await fetch('/api/socket')
        
        // Connect to socket
        socketRef.current = io({
          path: '/api/socket',
          addTrailingSlash: false,
        })

        const socket = socketRef.current

        socket.on('connect', () => {
          console.log('Connected to Socket.io server')
          setIsConnected(true)
          
          // Join the board room
          socket.emit('join-board', boardId)
        })

        socket.on('disconnect', () => {
          console.log('Disconnected from Socket.io server')
          setIsConnected(false)
        })

        socket.on('user-joined', (data) => {
          console.log('User joined:', data)
          setConnectedUsers(prev => [...prev, data.userId])
          
          addActivity({
            userEmail: 'system',
            activity: 'User joined the board',
            timestamp: data.timestamp
          })
        })

        socket.on('user-left', (data) => {
          console.log('User left:', data)
          setConnectedUsers(prev => prev.filter(id => id !== data.userId))
          
          addActivity({
            userEmail: 'system',
            activity: 'User left the board',
            timestamp: data.timestamp
          })
        })

        socket.on('task-moved', (data) => {
          console.log('Task moved by another user:', data)
          
          addActivity({
            userEmail: data.userEmail,
            activity: `moved "${data.taskTitle}" to another list`,
            timestamp: data.timestamp,
            details: { taskId: data.taskId, fromListId: data.fromListId, toListId: data.toListId }
          })
        })

        socket.on('task-created', (data) => {
          console.log('Task created by another user:', data)
          
          addActivity({
            userEmail: data.userEmail,
            activity: `created task "${data.task.title}"`,
            timestamp: data.timestamp,
            details: { taskId: data.task.id, listId: data.listId }
          })
        })

        socket.on('list-created', (data) => {
          console.log('List created by another user:', data)
          
          addActivity({
            userEmail: data.userEmail,
            activity: `created list "${data.list.name}"`,
            timestamp: data.timestamp,
            details: { listId: data.list.id }
          })
        })

        socket.on('lists-reordered', (data) => {
          console.log('Lists reordered by another user:', data)
          
          addActivity({
            userEmail: data.userEmail,
            activity: 'reordered the lists',
            timestamp: data.timestamp
          })
        })

        socket.on('user-activity', (data) => {
          console.log('User activity:', data)
          
          addActivity({
            userEmail: data.userEmail,
            activity: data.activity,
            timestamp: data.timestamp,
            details: data.details
          })
        })

      } catch (error) {
        console.error('Error initializing socket:', error)
      }
    }

    initSocket()

    return () => {
      if (socketRef.current) {
        socketRef.current.emit('leave-board', boardId)
        socketRef.current.disconnect()
        socketRef.current = null
        setIsConnected(false)
        setConnectedUsers([])
      }
    }
  }, [boardId, userEmail, enabled])

  const addActivity = (activity: {
    userEmail: string
    activity: string
    timestamp: string
    details?: any
  }) => {
    const newActivity = {
      id: Date.now().toString(),
      ...activity
    }
    
    setRecentActivity(prev => [newActivity, ...prev.slice(0, 49)]) // Keep last 50 activities
  }

  // Socket emit functions
  const emitTaskMoved = (data: {
    taskId: string
    fromListId: string
    toListId: string
    newPosition: number
    taskTitle: string
  }) => {
    if (socketRef.current && boardId && userEmail) {
      socketRef.current.emit('task-moved', {
        boardId,
        userEmail,
        ...data
      })
    }
  }

  const emitTaskCreated = (data: { listId: string; task: any }) => {
    if (socketRef.current && boardId && userEmail) {
      socketRef.current.emit('task-created', {
        boardId,
        userEmail,
        ...data
      })
    }
  }

  const emitListCreated = (list: any) => {
    if (socketRef.current && boardId && userEmail) {
      socketRef.current.emit('list-created', {
        boardId,
        userEmail,
        list
      })
    }
  }

  const emitListsReordered = (listIds: string[]) => {
    if (socketRef.current && boardId && userEmail) {
      socketRef.current.emit('lists-reordered', {
        boardId,
        userEmail,
        listIds
      })
    }
  }

  const emitUserActivity = (activity: string, details?: any) => {
    if (socketRef.current && boardId && userEmail) {
      socketRef.current.emit('user-activity', {
        boardId,
        userEmail,
        activity,
        details
      })
    }
  }

  return {
    socket: socketRef.current,
    isConnected,
    connectedUsers,
    recentActivity,
    emitTaskMoved,
    emitTaskCreated,
    emitListCreated,
    emitListsReordered,
    emitUserActivity
  }
}