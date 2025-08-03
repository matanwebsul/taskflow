'use client'

import { useSession, signOut } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { Modal } from '@/components/ui/modal'
import Link from 'next/link'
import { useSocket } from '@/hooks/useSocket'
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
  DragOverEvent,
  DragStartEvent,
  DragOverlay,
  defaultDropAnimationSideEffects,
  DropAnimation,
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  horizontalListSortingStrategy,
} from '@dnd-kit/sortable'
import {
  useSortable,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'

interface Task {
  id: string
  title: string
  description: string | null
  position: number
  assignee: {
    id: string
    name: string | null
    email: string
    avatar: string | null
  } | null
}

interface List {
  id: string
  name: string
  position: number
  tasks: Task[]
}

interface Board {
  id: string
  name: string
  description: string | null
  color: string
  workspace: {
    id: string
    name: string
  }
}

// Draggable Task Component
// Replace your DraggableTask component with this fixed version:
// Replace your DraggableTask component with this fixed version:

function DraggableTask({ task, onDeleteTask }: { task: Task, onDeleteTask: (taskId: string) => void }) {
    const {
      attributes,
      listeners,
      setNodeRef,
      transform,
      transition,
      isDragging,
    } = useSortable({ id: task.id })
  
    const style = {
      transform: CSS.Transform.toString(transform),
      transition,
    }
  
    const handleDeleteClick = (e: React.MouseEvent<HTMLButtonElement>) => {
      e.preventDefault()
      e.stopPropagation()
      // Additional safeguard - prevent any drag behavior
      const target = e.currentTarget as HTMLButtonElement
      if (target) {
        target.style.pointerEvents = 'none'
        setTimeout(() => {
          target.style.pointerEvents = 'auto'
        }, 100)
      }
      onDeleteTask(task.id)
    }
  
    return (
      <div
        ref={setNodeRef}
        style={style}
        className={`bg-white rounded-lg p-3 shadow-sm border border-gray-200 hover:shadow-md transition-shadow ${
          isDragging ? 'opacity-50' : ''
        }`}
      >
        <div className="flex justify-between items-start">
          <div 
            className="flex-1 cursor-pointer"
            {...attributes}
            {...listeners}
          >
            <h4 className="font-medium text-gray-900 mb-1">{task.title}</h4>
            {task.description && (
              <p className="text-sm text-gray-600 mb-2">{task.description}</p>
            )}
          </div>
          
          {/* FIXED: Isolated delete button outside drag listeners */}
          <button
            onClick={handleDeleteClick}
            className="ml-2 text-gray-400 hover:text-red-500 transition-all p-1 rounded hover:bg-red-50"
            title="Delete task"
            style={{ touchAction: 'none' }} // Prevent touch events from interfering
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        </div>
        
        {task.assignee && (
          <div className="flex items-center space-x-2 mt-2">
            <div className="w-6 h-6 bg-indigo-100 rounded-full flex items-center justify-center">
              <span className="text-xs font-medium text-indigo-600">
                {task.assignee.name?.[0] || task.assignee.email[0].toUpperCase()}
              </span>
            </div>
            <span className="text-xs text-gray-500">
              {task.assignee.name || task.assignee.email}
            </span>
          </div>
        )}
      </div>
    )
  }
// Droppable List Component
// Replace your DroppableList component with this updated version:

function DroppableList({ 
    list, 
    onAddTask, 
    onDeleteTask, 
    onDeleteList 
  }: { 
    list: List, 
    onAddTask: (listId: string) => void, 
    onDeleteTask: (taskId: string) => void,
    onDeleteList: (listId: string, listName: string) => void
  }) {
    const {
      attributes,
      listeners,
      setNodeRef,
      transform,
      transition,
      isDragging,
    } = useSortable({ id: list.id })
  
    const style = {
      transform: CSS.Transform.toString(transform),
      transition,
    }
  
    // Ensure tasks is always an array and filter out any invalid tasks
    const tasks = Array.isArray(list?.tasks) ? list.tasks.filter(task => task && task.id) : []
    const taskIds = tasks.map(task => task.id).filter(Boolean)
  
    return (
      <div
        ref={setNodeRef}
        style={style}
        className={`flex-shrink-0 w-80 ${isDragging ? 'opacity-50' : ''}`}
      >
        <div className="bg-gray-100 rounded-lg p-4">
          {/* List Header */}
          <div className="flex justify-between items-center mb-4">
            <div 
              {...attributes}
              {...listeners}
              className="cursor-grab active:cursor-grabbing flex-1"
            >
              <h3 className="font-semibold text-gray-900">{list.name}</h3>
            </div>
            
            <div className="flex items-center space-x-2">
              {/* Add Task Button */}
              <button
                onClick={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  onAddTask(list.id)
                }}
                className="text-gray-500 hover:text-gray-700 p-1 rounded hover:bg-gray-200"
                title="Add task"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
              </button>
              
              {/* Delete List Button */}
              <button
                onClick={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  onDeleteList(list.id, list.name)
                }}
                className="text-gray-500 hover:text-red-500 p-1 rounded hover:bg-red-50"
                title="Delete list"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </button>
            </div>
          </div>
  
          {/* Tasks */}
          <div className="space-y-3 min-h-[100px]">
            <SortableContext items={taskIds} strategy={verticalListSortingStrategy}>
              {tasks.map((task) => (
                <DraggableTask key={task.id} task={task} onDeleteTask={onDeleteTask} />
              ))}
            </SortableContext>
          </div>
        </div>
      </div>
    )
  }
  
export default function BoardDetailPage({ 
  params 
}: { 
  params: Promise<{ boardId: string }> 
}) {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [boardId, setBoardId] = useState<string>('')
  const [board, setBoard] = useState<Board | null>(null)
  const [lists, setLists] = useState<List[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [activeId, setActiveId] = useState<string | null>(null)
  
  // List creation modal
  const [isCreateListModalOpen, setIsCreateListModalOpen] = useState(false)
  const [isCreatingList, setIsCreatingList] = useState(false)
  const [listName, setListName] = useState('')
  
  // Task creation modal
  const [isCreateTaskModalOpen, setIsCreateTaskModalOpen] = useState(false)
  const [isCreatingTask, setIsCreatingTask] = useState(false)
  const [taskTitle, setTaskTitle] = useState('')
  const [taskDescription, setTaskDescription] = useState('')
  const [selectedListId, setSelectedListId] = useState<string>('')
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
const [taskToDelete, setTaskToDelete] = useState<string | null>(null)
// Add these with your other useState declarations
const [isDeleteListModalOpen, setIsDeleteListModalOpen] = useState(false)
const [listToDelete, setListToDelete] = useState<{ id: string; name: string } | null>(null)

  // Initialize Socket.io for real-time collaboration
  const {
    isConnected,
    connectedUsers,
    recentActivity,
    emitTaskMoved,
    emitTaskCreated,
    emitListCreated,
    emitListsReordered,
    emitUserActivity
  } = useSocket({
    boardId,
    userEmail: session?.user?.email || '',
    enabled: !!session?.user?.email && !!boardId
  })

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  )

  useEffect(() => {
    params.then((resolvedParams) => {
      setBoardId(resolvedParams.boardId)
      
      if (status === 'loading') return
      if (!session) {
        router.push('/auth/login')
        return
      }
      fetchBoardAndLists(resolvedParams.boardId)
    })
  }, [session, status, params, router])

  const fetchBoardAndLists = async (currentBoardId: string) => {
    try {
      // Fetch board details
      const boardResponse = await fetch(`/api/boards?boardId=${currentBoardId}`)
      if (boardResponse.ok) {
        const board = await boardResponse.json()
        setBoard(board)
      }

      // Fetch lists with tasks
      const listsResponse = await fetch(`/api/lists?boardId=${currentBoardId}`)
      if (listsResponse.ok) {
        const listsData = await listsResponse.json()
        // Ensure each list has a tasks array
        const normalizedLists = listsData.map((list: any) => ({
          ...list,
          tasks: list.tasks || []
        }))
        setLists(normalizedLists)
      }
    } catch (error) {
      console.error('Error fetching data:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event
    
    // Don't start drag if lists aren't properly loaded
    if (!Array.isArray(lists) || lists.length === 0) {
      return
    }
    
    setActiveId(active.id as string)
  }

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event
    
    if (!over || !Array.isArray(lists) || lists.length === 0) return

    const activeId = active.id as string
    const overId = over.id as string

    // Find the containers
    const activeContainer = findContainer(activeId)
    const overContainer = findContainer(overId)

    if (!activeContainer || !overContainer) return
    if (activeContainer === overContainer) return

    // Moving task between lists
    setLists((prev) => {
      if (!Array.isArray(prev)) return prev
      
      const activeList = prev.find(list => list && list.id === activeContainer)
      const overList = prev.find(list => list && list.id === overContainer)
      
      if (!activeList || !overList) return prev
      
      const activeItems = activeList.tasks || []
      const overItems = overList.tasks || []

      const activeIndex = activeItems.findIndex(task => task && task.id === activeId)
      const overIndex = overItems.findIndex(task => task && task.id === overId)

      if (activeIndex === -1) return prev

      let newIndex: number
      if (overId in prev.reduce((acc, list) => ({ ...acc, [list.id]: list }), {})) {
        // Dropping on a list
        newIndex = overItems.length + 1
      } else {
        // Dropping on a task
        const isBelowOverItem = over && overIndex < overItems.length - 1
        const modifier = isBelowOverItem ? 1 : 0
        newIndex = overIndex >= 0 ? overIndex + modifier : overItems.length + 1
      }

      return prev.map(list => {
        if (!list) return list
        
        if (list.id === activeContainer) {
          return {
            ...list,
            tasks: (list.tasks || []).filter(task => task && task.id !== activeId)
          }
        } else if (list.id === overContainer) {
          const newTask = activeItems[activeIndex]
          if (!newTask) return list
          
          const newTasks = [...(list.tasks || [])]
          newTasks.splice(newIndex, 0, newTask)
          return {
            ...list,
            tasks: newTasks
          }
        }
        return list
      })
    })
  }

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event

    if (!over || !Array.isArray(lists) || lists.length === 0) {
      setActiveId(null)
      return
    }

    const activeId = active.id as string
    const overId = over.id as string

    // Check if we're dragging a list
    const isActiveList = lists.some(list => list && list.id === activeId)
    const isOverList = lists.some(list => list && list.id === overId)

    if (isActiveList && isOverList) {
      // Reordering lists
      const oldIndex = lists.findIndex(list => list && list.id === activeId)
      const newIndex = lists.findIndex(list => list && list.id === overId)

      if (oldIndex !== -1 && newIndex !== -1 && oldIndex !== newIndex) {
        const newLists = arrayMove(lists, oldIndex, newIndex)
        setLists(newLists)

        // Update list positions in database
        await updateListPositions(newLists)
        
        // Emit real-time event
        emitListsReordered(newLists.map(list => list.id))
      }
      setActiveId(null)
      return
    }

    // Handle task dragging
    const activeContainer = findContainer(activeId)
    const overContainer = findContainer(overId)

    if (!activeContainer || !overContainer) {
      setActiveId(null)
      return
    }

    if (activeContainer === overContainer) {
      // Reordering within the same list
      const list = lists.find(list => list && list.id === activeContainer)
      if (!list || !Array.isArray(list.tasks)) {
        setActiveId(null)
        return
      }

      const oldIndex = list.tasks.findIndex(task => task && task.id === activeId)
      const newIndex = list.tasks.findIndex(task => task && task.id === overId)

      if (oldIndex !== -1 && newIndex !== -1 && oldIndex !== newIndex) {
        const reorderedTasks = arrayMove(list.tasks, oldIndex, newIndex)
        
        setLists(prev => prev.map(list => {
          if (list && list.id === activeContainer) {
            return {
              ...list,
              tasks: reorderedTasks
            }
          }
          return list
        }))

        // Update task positions in database
        await updateTaskPositions(activeContainer, reorderedTasks)
      }
    } else {
      // Moving between lists - just update the task's list, don't modify positions in handleDragOver
      const task = lists.flatMap(l => l.tasks || []).find(t => t && t.id === activeId)
      const fromList = lists.find(l => l && l.id === activeContainer)
      const toList = lists.find(l => l && l.id === overContainer)
      
      await updateTaskList(activeId, overContainer)
      
      // Emit real-time event
      if (task && fromList && toList) {
        emitTaskMoved({
          taskId: activeId,
          fromListId: activeContainer,
          toListId: overContainer,
          newPosition: 0, // Will be handled by server
          taskTitle: task.title
        })
      }
      
      // Refresh the data to get the correct positions
      await fetchBoardAndLists(boardId)
    }

    setActiveId(null)
  }

  const findContainer = (id: string): string | null => {
    if (!id || !Array.isArray(lists) || lists.length === 0) {
      return null
    }

    // Check if it's a task
    for (const list of lists) {
      if (list && Array.isArray(list.tasks)) {
        if (list.tasks.some(task => task && task.id === id)) {
          return list.id
        }
      }
    }
    
    // Check if it's a list
    if (lists.some(list => list && list.id === id)) {
      return id
    }

    return null
  }

  const updateListPositions = async (newLists: List[]) => {
    try {
      await fetch('/api/lists/reorder', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          boardId,
          listIds: newLists.map(list => list.id),
        }),
      })
    } catch (error) {
      console.error('Error updating list positions:', error)
    }
  }

  const updateTaskPositions = async (listId: string, tasks: Task[]) => {
    try {
      await fetch('/api/tasks/reorder', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          listId,
          taskIds: tasks.map(task => task.id),
        }),
      })
    } catch (error) {
      console.error('Error updating task positions:', error)
    }
  }

  const updateTaskList = async (taskId: string, newListId: string) => {
    try {
      await fetch(`/api/tasks/${taskId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          listId: newListId,
        }),
      })
    } catch (error) {
      console.error('Error moving task:', error)
    }
  }

  const handleCreateList = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!listName.trim() || !boardId) return

    setIsCreatingList(true)
    try {
      const response = await fetch('/api/lists', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: listName,
          boardId: boardId,
        }),
      })

      if (response.ok) {
        const newList = await response.json()
        // Ensure the new list has a tasks array
        const normalizedList = { ...newList, tasks: newList.tasks || [] }
        setLists(prev => [...prev, normalizedList])
        setIsCreateListModalOpen(false)
        setListName('')
        
        // Emit real-time event
        emitListCreated(normalizedList)
      } else {
        alert('Failed to create list')
      }
    } catch (error) {
      console.error('Error creating list:', error)
      alert('Something went wrong')
    } finally {
      setIsCreatingList(false)
    }
  }

  const handleDeleteList = (listId: string, listName: string) => {
    setListToDelete({ id: listId, name: listName })
    setIsDeleteListModalOpen(true)
  }
  
  const confirmDeleteList = async () => {
    if (!listToDelete) return
  
    try {
      const response = await fetch(`/api/lists/${listToDelete.id}`, {
        method: 'DELETE',
      })
  
      if (response.ok) {
        // Remove list from the UI
        setLists(prev => prev.filter(list => list.id !== listToDelete.id))
      } else {
        alert('Failed to delete list')
      }
    } catch (error) {
      console.error('Error deleting list:', error)
      alert('Something went wrong')
    } finally {
      setIsDeleteListModalOpen(false)
      setListToDelete(null)
    }
  }

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!taskTitle.trim() || !selectedListId) return

    setIsCreatingTask(true)
    try {
      const response = await fetch('/api/tasks', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: taskTitle,
          description: taskDescription,
          listId: selectedListId,
        }),
      })

      if (response.ok) {
        const newTask = await response.json()
        setLists(prev => prev.map(list => 
          list.id === selectedListId 
            ? { ...list, tasks: [...(list.tasks || []), newTask] }
            : list
        ))
        setIsCreateTaskModalOpen(false)
        setTaskTitle('')
        setTaskDescription('')
        setSelectedListId('')
        
        // Emit real-time event
        emitTaskCreated({ listId: selectedListId, task: newTask })
      } else {
        alert('Failed to create task')
      }
    } catch (error) {
      console.error('Error creating task:', error)
      alert('Something went wrong')
    } finally {
      setIsCreatingTask(false)
    }
  }

  

  const openTaskModal = (listId: string) => {
    setSelectedListId(listId)
    setIsCreateTaskModalOpen(true)
  }

  const handleDeleteTask = async (taskId: string) => {
    setTaskToDelete(taskId)
    setIsDeleteModalOpen(true)
  }
  
  const confirmDeleteTask = async () => {
    if (!taskToDelete) return
  
    try {
      const response = await fetch(`/api/tasks/${taskToDelete}`, {
        method: 'DELETE',
      })
  
      if (response.ok) {
        // Remove task from the UI
        setLists(prev => prev.map(list => ({
          ...list,
          tasks: list.tasks.filter(task => task.id !== taskToDelete)
        })))
      } else {
        alert('Failed to delete task')
      }
    } catch (error) {
      console.error('Error deleting task:', error)
      alert('Something went wrong')
    } finally {
      setIsDeleteModalOpen(false)
      setTaskToDelete(null)
    }
  }

  // Get the active task for drag overlay - with proper error handling
  const activeTask = activeId && lists.length > 0 
    ? lists.flatMap(list => list.tasks || []).find(task => task && task.id === activeId) 
    : null

  const dropAnimation: DropAnimation = {
    sideEffects: defaultDropAnimationSideEffects({
      styles: {
        active: {
          opacity: '0.4',
        },
      },
    }),
  }

  if (status === 'loading' || isLoading || !boardId) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600 mx-auto"></div>
          <p className="mt-2 text-gray-600">Loading board...</p>
        </div>
      </div>
    )
  }

  if (!session || !board) {
    return null
  }

  console.log('Main component - handleDeleteTask exists:', typeof handleDeleteTask)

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
              <h2 className="text-xl font-semibold text-gray-700">{board.name}</h2>
            </div>
            
            <div className="flex items-center space-x-4">
              {/* Real-time Status Indicator */}
              <div className="flex items-center space-x-2">
                <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`}></div>
                <span className="text-xs text-gray-500">
                  {isConnected ? 'Live' : 'Offline'}
                </span>
                {connectedUsers.length > 0 && (
                  <span className="text-xs text-gray-500">
                    +{connectedUsers.length} online
                  </span>
                )}
              </div>
              
              <button
                onClick={() => setIsCreateListModalOpen(true)}
                className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-md font-medium transition-colors"
              >
                Add List
              </button>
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

      {/* Main Content - Kanban Board */}
      <main className="p-6">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
        >
          <div className="flex space-x-6 overflow-x-auto pb-6">
            <SortableContext items={lists.map(list => list.id)} strategy={horizontalListSortingStrategy}>
            {lists.map((list) => (
  <DroppableList 
    key={list.id} 
    list={list} 
    onAddTask={openTaskModal}
    onDeleteTask={handleDeleteTask}
    onDeleteList={handleDeleteList}  // Add this line
  />
))}
            </SortableContext>

            {/* Add List Button */}
            <div className="flex-shrink-0 w-80">
              <button
                onClick={() => setIsCreateListModalOpen(true)}
                className="w-full h-32 border-2 border-dashed border-gray-300 rounded-lg flex items-center justify-center text-gray-500 hover:text-gray-700 hover:border-gray-400 transition-colors"
              >
                <div className="text-center">
                  <svg className="w-8 h-8 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                  </svg>
                  <span className="font-medium">Add Another List</span>
                </div>
              </button>
            </div>
          </div>

          <DragOverlay dropAnimation={dropAnimation}>
            {activeTask && activeTask.id ? <DraggableTask task={activeTask} onDeleteTask={handleDeleteTask} /> : null}
          </DragOverlay>
        </DndContext>
      </main>

      {/* Create List Modal */}
      <Modal
        isOpen={isCreateListModalOpen}
        onClose={() => setIsCreateListModalOpen(false)}
        title="Create New List"
      >
        <form onSubmit={handleCreateList} className="space-y-4">
          <div>
            <label htmlFor="listName" className="block text-sm font-medium text-gray-700 mb-1">
              List Name
            </label>
            <input
              type="text"
              id="listName"
              value={listName}
              onChange={(e) => setListName(e.target.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
              placeholder="To Do, In Progress, Done..."
              required
            />
          </div>

          <div className="flex justify-end space-x-3 pt-4">
            <button
              type="button"
              onClick={() => setIsCreateListModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isCreatingList || !listName.trim()}
              className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 border border-transparent rounded-md hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isCreatingList ? 'Creating...' : 'Create List'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Create Task Modal */}
      <Modal
        isOpen={isCreateTaskModalOpen}
        onClose={() => setIsCreateTaskModalOpen(false)}
        title="Create New Task"
      >
        <form onSubmit={handleCreateTask} className="space-y-4">
          <div>
            <label htmlFor="taskTitle" className="block text-sm font-medium text-gray-700 mb-1">
              Task Title
            </label>
            <input
              type="text"
              id="taskTitle"
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
              placeholder="What needs to be done?"
              required
            />
          </div>
          
          <div>
            <label htmlFor="taskDescription" className="block text-sm font-medium text-gray-700 mb-1">
              Description (optional)
            </label>
            <textarea
              id="taskDescription"
              value={taskDescription}
              onChange={(e) => setTaskDescription(e.target.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
              placeholder="Add more details..."
              rows={3}
            />
          </div>

          <div className="flex justify-end space-x-3 pt-4">
            <button
              type="button"
              onClick={() => setIsCreateTaskModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isCreatingTask || !taskTitle.trim()}
              className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 border border-transparent rounded-md hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isCreatingTask ? 'Creating...' : 'Create Task'}
            </button>
          </div>
        </form>
      </Modal>
      {/* Delete Confirmation Modal */}
<Modal
  isOpen={isDeleteModalOpen}
  onClose={() => {
    setIsDeleteModalOpen(false)
    setTaskToDelete(null)
  }}
  title="Delete Task"
>
  <div className="space-y-4">
    <p className="text-gray-600">
      Are you sure you want to delete this task? This action cannot be undone.
    </p>
    
    <div className="flex justify-end space-x-3 pt-4">
      <button
        type="button"
        onClick={() => {
          setIsDeleteModalOpen(false)
          setTaskToDelete(null)
        }}
        className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
      >
        Cancel
      </button>
      <button
        onClick={confirmDeleteTask}
        className="px-4 py-2 text-sm font-medium text-white bg-red-600 border border-transparent rounded-md hover:bg-red-700"
      >
        Delete Task
      </button>
    </div>
  </div>
</Modal>
{/* Delete List Confirmation Modal */}
<Modal
  isOpen={isDeleteListModalOpen}
  onClose={() => {
    setIsDeleteListModalOpen(false)
    setListToDelete(null)
  }}
  title="Delete List"
>
  <div className="space-y-4">
    <p className="text-gray-600">
      Are you sure you want to delete the list <strong>"{listToDelete?.name}"</strong>? 
    </p>
    <p className="text-sm text-gray-500">
      This will also delete all tasks in this list. This action cannot be undone.
    </p>
    
    <div className="flex justify-end space-x-3 pt-4">
      <button
        type="button"
        onClick={() => {
          setIsDeleteListModalOpen(false)
          setListToDelete(null)
        }}
        className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
      >
        Cancel
      </button>
      <button
        onClick={confirmDeleteList}
        className="px-4 py-2 text-sm font-medium text-white bg-red-600 border border-transparent rounded-md hover:bg-red-700"
      >
        Delete List
      </button>
    </div>
  </div>
</Modal>
    </div>
  )
}