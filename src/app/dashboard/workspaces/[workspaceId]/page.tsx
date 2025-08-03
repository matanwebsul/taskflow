'use client'

import { useSession, signOut } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { Modal } from '@/components/ui/modal'
import Link from 'next/link'

interface Board {
  id: string
  name: string
  description: string | null
  color: string
  _count: {
    lists: number
  }
}

interface Workspace {
  id: string
  name: string
  description: string | null
}

export default function WorkspaceDetailPage({ 
  params 
}: { 
  params: Promise<{ workspaceId: string }> 
}) {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [workspaceId, setWorkspaceId] = useState<string>('')
  const [workspace, setWorkspace] = useState<Workspace | null>(null)
  const [boards, setBoards] = useState<Board[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [isCreatingBoard, setIsCreatingBoard] = useState(false)
  const [boardName, setBoardName] = useState('')
  const [boardDescription, setBoardDescription] = useState('')
  const [boardColor, setBoardColor] = useState('#3b82f6')

  const colors = [
    '#3b82f6', // Blue
    '#ef4444', // Red  
    '#10b981', // Green
    '#f59e0b', // Yellow
    '#8b5cf6', // Purple
    '#06b6d4', // Cyan
    '#ec4899', // Pink
    '#84cc16', // Lime
  ]

  useEffect(() => {
    // Unwrap params Promise first
    params.then((resolvedParams) => {
      setWorkspaceId(resolvedParams.workspaceId)
      
      if (status === 'loading') return
      if (!session) {
        router.push('/auth/login')
        return
      }
      fetchWorkspaceAndBoards(resolvedParams.workspaceId)
    })
  }, [session, status, params, router])

  const fetchWorkspaceAndBoards = async (currentWorkspaceId: string) => {
    try {
      // Fetch workspace details
      const workspaceResponse = await fetch(`/api/workspaces`)
      if (workspaceResponse.ok) {
        const workspaces = await workspaceResponse.json()
        const currentWorkspace = workspaces.find((w: Workspace) => w.id === currentWorkspaceId)
        setWorkspace(currentWorkspace || null)
      }

      // Fetch boards - using the parameter instead of params.workspaceId
      const boardsResponse = await fetch(`/api/boards?workspaceId=${currentWorkspaceId}`)
      if (boardsResponse.ok) {
        const boardsData = await boardsResponse.json()
        setBoards(boardsData)
      }
    } catch (error) {
      console.error('Error fetching data:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleCreateBoard = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!boardName.trim() || !workspaceId) return

    setIsCreatingBoard(true)
    try {
      const response = await fetch('/api/boards', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: boardName,
          description: boardDescription,
          color: boardColor,
          workspaceId: workspaceId, // Using state variable instead of params.workspaceId
        }),
      })

      if (response.ok) {
        const newBoard = await response.json()
        setBoards(prev => [newBoard, ...prev])
        setIsCreateModalOpen(false)
        setBoardName('')
        setBoardDescription('')
        setBoardColor('#3b82f6')
      } else {
        alert('Failed to create board')
      }
    } catch (error) {
      console.error('Error creating board:', error)
      alert('Something went wrong')
    } finally {
      setIsCreatingBoard(false)
    }
  }

  if (status === 'loading' || isLoading || !workspaceId) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600 mx-auto"></div>
          <p className="mt-2 text-gray-600">Loading...</p>
        </div>
      </div>
    )
  }

  if (!session || !workspace) {
    return null
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Navigation Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center space-x-4">
              <Link 
                href="/dashboard"
                className="text-gray-500 hover:text-gray-700"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </Link>
              <h1 className="text-2xl font-bold text-gray-900">TaskFlow</h1>
              <span className="text-gray-400">•</span>
              <h2 className="text-xl font-semibold text-gray-700">{workspace.name}</h2>
            </div>
            
            <div className="flex items-center space-x-4">
              <span className="text-sm text-gray-700">
                {session.user?.name || session.user?.email}
              </span>
              <button
                onClick={() => signOut({ callbackUrl: '/' })}
                className="bg-gray-100 hover:bg-gray-200 px-3 py-2 rounded-md text-sm font-medium text-gray-700 transition-colors"
              >
                Sign out
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">{workspace.name}</h1>
            {workspace.description && (
              <p className="text-gray-600 mt-1">{workspace.description}</p>
            )}
            <p className="text-sm text-gray-500 mt-2">{boards.length} boards</p>
          </div>
          <button
            onClick={() => setIsCreateModalOpen(true)}
            className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-md font-medium transition-colors"
          >
            Create Board
          </button>
        </div>

        {/* Boards Grid */}
        {boards.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {boards.map((board) => (
              <div
                key={board.id}
                className="group cursor-pointer"
                onClick={() => router.push(`/dashboard/boards/${board.id}`)}
              >
                <div 
                  className="h-32 rounded-lg p-4 text-white font-medium group-hover:opacity-90 transition-opacity"
                  style={{ backgroundColor: board.color }}
                >
                  <h3 className="font-semibold">{board.name}</h3>
                  {board.description && (
                    <p className="text-sm opacity-90 mt-2">{board.description}</p>
                  )}
                </div>
                <div className="mt-2 text-sm text-gray-500">
                  {board._count.lists} lists
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-12">
            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
              </svg>
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">No boards yet</h3>
            <p className="text-gray-500 mb-4">Create your first board to start organizing tasks</p>
            <button
              onClick={() => setIsCreateModalOpen(true)}
              className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-md font-medium transition-colors"
            >
              Create Your First Board
            </button>
          </div>
        )}
      </main>

      {/* Create Board Modal */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Create New Board"
      >
        <form onSubmit={handleCreateBoard} className="space-y-4">
          <div>
            <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-1">
              Board Name
            </label>
            <input
              type="text"
              id="name"
              value={boardName}
              onChange={(e) => setBoardName(e.target.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
              placeholder="My Project Board"
              required
            />
          </div>
          
          <div>
            <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-1">
              Description (optional)
            </label>
            <textarea
              id="description"
              value={boardDescription}
              onChange={(e) => setBoardDescription(e.target.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
              placeholder="What's this board for?"
              rows={3}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Board Color
            </label>
            <div className="flex space-x-2">
              {colors.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setBoardColor(color)}
                  className={`w-8 h-8 rounded-full border-2 ${
                    boardColor === color ? 'border-gray-800' : 'border-gray-300'
                  }`}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </div>

          <div className="flex justify-end space-x-3 pt-4">
            <button
              type="button"
              onClick={() => setIsCreateModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isCreatingBoard || !boardName.trim()}
              className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 border border-transparent rounded-md hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isCreatingBoard ? 'Creating...' : 'Create Board'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}