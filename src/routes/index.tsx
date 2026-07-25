import { createFileRoute } from '@tanstack/react-router'
import { useState, useEffect, useMemo, useCallback } from 'react'
import { 
  Star, Trash, Plus, Search, Folder, Tag, Globe, ExternalLink, 
  Clock, Sparkles, List, BookOpen, Heart, Info, 
  AlertTriangle, CheckCircle2, Sliders, X, Copy, FileText, 
  Import, Download, RefreshCw, Layers, Check, Edit2, Play,
  Sun, Moon, Command, WifiOff, Wifi, Menu, Zap
} from 'lucide-react'
import storageAdapter from '@/lib/storage-adapter'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { 
  Dialog, DialogContent, DialogDescription, DialogFooter, 
  DialogHeader, DialogTitle, DialogClose 
} from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar'
import { AppSidebar } from '@/components/app-sidebar'

// Interfaces
interface Bookmark {
  id: string
  title: string
  url: string
  category: string
  tags: string[]
  notes: string
  priority: 'low' | 'medium' | 'high'
  starred: boolean
  unread: boolean
  dateAdded: string
  pinned?: boolean
}

interface Category {
  id: string
  name: string
  color: string
  parentId?: string
}

interface TabSession {
  id: string
  name: string
  description: string
  urls: string[]
}

interface ThemeConfig {
  blur: number
  opacity: number
  accent: string
}

// Accent Colors
const ACCENTS = [
  { name: 'Indigo', value: '#6366f1' },
  { name: 'Blue', value: '#3b82f6' },
  { name: 'Cyan', value: '#06b6d4' },
  { name: 'Emerald', value: '#10b981' },
  { name: 'Amber', value: '#f59e0b' },
  { name: 'Pink', value: '#ec4899' },
  { name: 'Violet', value: '#8b5cf6' }
]

const GRADIENTS = [
  'from-indigo-600 to-cyan-500',
  'from-pink-500 to-rose-600',
  'from-emerald-500 to-blue-600',
  'from-amber-500 to-rose-500',
  'from-violet-600 to-fuchsia-500',
  'from-blue-600 to-purple-600'
]

// Default initial data
const DEFAULT_CATEGORIES: Category[] = [
  { id: 'cat-work', name: 'Work & Projects', color: '#3b82f6' },
  { id: 'cat-dev', name: 'Development', color: '#6366f1' },
  { id: 'cat-learning', name: 'Learning & Study', color: '#10b981' },
  { id: 'cat-design', name: 'Design & Inspiration', color: '#ec4899' },
  { id: 'cat-entertainment', name: 'Entertainment', color: '#8b5cf6' }
]

const DEFAULT_BOOKMARKS: Bookmark[] = [
  {
    id: 'bm-1',
    title: 'Google Maps Platform Documentation',
    url: 'https://developers.google.com/maps',
    category: 'cat-dev',
    tags: ['maps', 'api', 'dev'],
    notes: 'API guides and maps styling documentation for custom integrations.',
    priority: 'high',
    starred: true,
    unread: false,
    dateAdded: new Date().toISOString()
  },
  {
    id: 'bm-2',
    title: 'GitHub - Code Repository Platform',
    url: 'https://github.com',
    category: 'cat-work',
    tags: ['git', 'code', 'collaboration'],
    notes: 'Daily coding repositories, issue tracking, and version control.',
    priority: 'high',
    starred: true,
    unread: false,
    dateAdded: new Date(Date.now() - 3600000).toISOString()
  },
  {
    id: 'bm-3',
    title: 'Dribbble - Discover Design & Creatives',
    url: 'https://dribbble.com',
    category: 'cat-design',
    tags: ['ui', 'ux', 'inspiration'],
    notes: 'Web UI layout ideas and typography inspiration boards.',
    priority: 'medium',
    starred: false,
    unread: true,
    dateAdded: new Date(Date.now() - 7200000).toISOString()
  },
  {
    id: 'bm-4',
    title: 'MDN Web Docs - HTML, CSS, JS Guide',
    url: 'https://developer.mozilla.org',
    category: 'cat-learning',
    tags: ['javascript', 'css', 'reference'],
    notes: 'The ultimate web technologies reference documentation. Study daily.',
    priority: 'medium',
    starred: false,
    unread: false,
    dateAdded: new Date(Date.now() - 86400000).toISOString()
  },
  {
    id: 'bm-5',
    title: 'YouTube - Video Content',
    url: 'https://youtube.com',
    category: 'cat-entertainment',
    tags: ['video', 'media', 'relaxation'],
    notes: 'Tech video logs and lo-fi beats for coding session background noise.',
    priority: 'low',
    starred: false,
    unread: true,
    dateAdded: new Date(Date.now() - 172800000).toISOString()
  }
]

const DEFAULT_SESSIONS: TabSession[] = [
  {
    id: 'sess-1',
    name: 'Daily Standup & Dev',
    description: 'Common developer setup for morning check-ins and repo management.',
    urls: [
      'https://github.com',
      'https://developer.mozilla.org',
      'https://stackoverflow.com'
    ]
  }
]

function App() {
  // State variables
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [sessions, setSessions] = useState<TabSession[]>([])
  const [trashBookmarks, setTrashBookmarks] = useState<Bookmark[]>([])
  const [currentFilter, setCurrentFilter] = useState<string>('all') // 'all', 'starred', 'unread', 'sessions', 'trash', or cat-id, or tag:tagname
  const [viewMode, setViewMode] = useState<'list' | 'headlines' | 'moodboard'>('list')
  const [searchQuery, setSearchQuery] = useState<string>('')
  const [priorityFilter, setPriorityFilter] = useState<string>('all')
  const [sortOrder, setSortOrder] = useState<string>('date-desc')

  // Command Palette states
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false)
  const [cmdQuery, setCmdQuery] = useState('')
  const [activeCmdIndex, setActiveCmdIndex] = useState(0)

  // Multi-select bulk state
  const [selectedBms, setSelectedBms] = useState<string[]>([])

  // Theme and skeleton states
  const [darkMode, setDarkMode] = useState<boolean>(true)
  const [isLoading, setIsLoading] = useState<boolean>(false)

  // Modals Open State
  const [isBookmarkModalOpen, setIsBookmarkModalOpen] = useState(false)
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false)
  const [isSessionModalOpen, setIsSessionModalOpen] = useState(false)
  const [isImportExportOpen, setIsImportExportOpen] = useState(false)
  const [isDiagnosticsOpen, setIsDiagnosticsOpen] = useState(false)
  const [isCustomizerOpen, setIsCustomizerOpen] = useState(false)

  // Browser Offline Indicator State (set post-mount so SSR + hydration agree)
  const [isOffline, setIsOffline] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [sidebarHydrated, setSidebarHydrated] = useState(false)

  // Hydrate sidebar open/closed from storage (default: open on ≥md, closed on mobile)
  useEffect(() => {
    try {
      const stored = localStorage.getItem('tf_sidebar_open')
      if (stored === '1' || stored === '0') {
        setSidebarOpen(stored === '1')
      } else {
        setSidebarOpen(typeof window !== 'undefined' && window.innerWidth >= 768)
      }
    } catch {}
    setSidebarHydrated(true)
  }, [])

  useEffect(() => {
    if (!sidebarHydrated) return
    try { localStorage.setItem('tf_sidebar_open', sidebarOpen ? '1' : '0') } catch {}
  }, [sidebarOpen, sidebarHydrated])

  // Broken Link & Connectivity Scan State
  const [mockScanResults, setMockScanResults] = useState<Record<string, { status: 'idle' | 'checking' | 'online' | 'offline' | 'error'; code?: number; message?: string; latency?: number }>>({})
  const [isScanningConnectivity, setIsScanningConnectivity] = useState(false)

  // Edit State
  const [editBookmarkId, setEditBookmarkId] = useState<string | null>(null)
  const [editSessionId, setEditSessionId] = useState<string | null>(null)

  // Form states
  const [bmUrl, setBmUrl] = useState('')
  const [bmTitle, setBmTitle] = useState('')
  const [bmCategory, setBmCategory] = useState('')
  const [bmPriority, setBmPriority] = useState<'low' | 'medium' | 'high'>('medium')
  const [bmTags, setBmTags] = useState('')
  const [bmNotes, setBmNotes] = useState('')
  const [bmStarred, setBmStarred] = useState(false)
  const [bmUnread, setBmUnread] = useState(false)

  const [catName, setCatName] = useState('')
  const [catColor, setCatColor] = useState('#6366f1')
  const [catParentId, setCatParentId] = useState('')

  const [sessName, setSessName] = useState('')
  const [sessDesc, setSessDesc] = useState('')
  const [sessUrlInput, setSessUrlInput] = useState('')
  const [sessUrls, setSessUrls] = useState<string[]>([])

  // Bulk Import state
  const [bulkInput, setBulkInput] = useState('')
  const [bulkCategory, setBulkCategory] = useState('')

  // Import duplicate review state
  type PendingDupItem = {
    incoming: Bookmark
    existing: Bookmark
    action: 'keep-both' | 'skip'
  }
  const [isDuplicateReviewOpen, setIsDuplicateReviewOpen] = useState(false)
  const [pendingImport, setPendingImport] = useState<{
    source: 'html' | 'json'
    newCategories: Category[]
    uniqueBookmarks: Bookmark[]
    duplicates: PendingDupItem[]
  } | null>(null)

  // Theme Customizer
  const [theme, setTheme] = useState<ThemeConfig>({
    blur: 16,
    opacity: 0.65,
    accent: '#6366f1'
  })

  // Toasts
  const [toasts, setToasts] = useState<{ id: string; text: string; type: 'success' | 'error' | 'info' }[]>([])

  // Load from Storage (chrome.storage.local or localStorage depending on context)
  useEffect(() => {
    const load = async () => {
      try {
        const stored = await storageAdapter.getMultiple<{
          tf_bookmarks: Bookmark[]
          tf_categories: Category[]
          tf_sessions: TabSession[]
          tf_trash: Bookmark[]
          tf_theme: ThemeConfig
          tf_view_mode: string
        }>(['tf_bookmarks', 'tf_categories', 'tf_sessions', 'tf_trash', 'tf_theme', 'tf_view_mode'])

        if (stored.tf_bookmarks) setBookmarks(stored.tf_bookmarks)
        else {
          setBookmarks(DEFAULT_BOOKMARKS)
          await storageAdapter.set('tf_bookmarks', DEFAULT_BOOKMARKS)
        }

        if (stored.tf_categories) setCategories(stored.tf_categories)
        else {
          setCategories(DEFAULT_CATEGORIES)
          await storageAdapter.set('tf_categories', DEFAULT_CATEGORIES)
        }

        if (stored.tf_sessions) setSessions(stored.tf_sessions)
        else {
          setSessions(DEFAULT_SESSIONS)
          await storageAdapter.set('tf_sessions', DEFAULT_SESSIONS)
        }

        if (stored.tf_trash) setTrashBookmarks(stored.tf_trash)
        if (stored.tf_theme) setTheme(stored.tf_theme)
        if (stored.tf_view_mode) setViewMode(stored.tf_view_mode as any)
      } catch (e) {
        console.error(e)
      }
    }
    load()
  }, [])




  // Sync Dark Mode state to classList on mount and state changes
  useEffect(() => {
    const storedDark = localStorage.getItem('tf_dark_mode')
    if (storedDark !== null) {
      setDarkMode(storedDark === 'true')
    } else {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
      setDarkMode(prefersDark)
    }
  }, [])

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark')
    } else {
      document.documentElement.classList.remove('dark')
    }
    localStorage.setItem('tf_dark_mode', String(darkMode))
  }, [darkMode])

  // Listen to network status (online/offline)
  useEffect(() => {
    // Initialize from the real browser value once we're on the client.
    if (typeof navigator !== 'undefined') setIsOffline(!navigator.onLine)

    const handleOnline = () => {
      setIsOffline(false)
      triggerToast('Network connection restored. Online mode activated.', 'success')
    }
    const handleOffline = () => {
      setIsOffline(true)
      triggerToast('You are currently offline. Banner indicator displayed.', 'info')
    }

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  // Skeleton Loader trigger when filter or search changes
  useEffect(() => {
    setIsLoading(true)
    const timer = setTimeout(() => {
      setIsLoading(false)
    }, 400)
    return () => clearTimeout(timer)
  }, [currentFilter, searchQuery, priorityFilter, sortOrder])

  // Sync to Storage (chrome.storage.local or localStorage)
  const syncBookmarks = useCallback((list: Bookmark[]) => {
    setBookmarks(list)
    storageAdapter.set('tf_bookmarks', list)
  }, [])

  const syncCategories = useCallback((list: Category[]) => {
    setCategories(list)
    storageAdapter.set('tf_categories', list)
  }, [])

  const syncSessions = useCallback((list: TabSession[]) => {
    setSessions(list)
    storageAdapter.set('tf_sessions', list)
  }, [])

  const syncTrash = useCallback((list: Bookmark[]) => {
    setTrashBookmarks(list)
    storageAdapter.set('tf_trash', list)
  }, [])

  const syncTheme = useCallback((cfg: ThemeConfig) => {
    setTheme(cfg)
    storageAdapter.set('tf_theme', cfg)
  }, [])

  // Keyboard listener for command palette
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault()
        setIsCommandPaletteOpen(prev => !prev)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  // Real-time sync: reflect changes made in other tabs of the same browser
  // immediately in this tab (storage events fire cross-tab, not in the tab
  // that made the write — same-tab updates already flow through React state).
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (!e.key || e.newValue === null) return
      try {
        switch (e.key) {
          case 'tf_bookmarks':
            setBookmarks(JSON.parse(e.newValue))
            break
          case 'tf_categories':
            setCategories(JSON.parse(e.newValue))
            break
          case 'tf_sessions':
            setSessions(JSON.parse(e.newValue))
            break
          case 'tf_trash':
            setTrashBookmarks(JSON.parse(e.newValue))
            break
          case 'tf_theme':
            setTheme(JSON.parse(e.newValue))
            break
          case 'tf_view_mode':
            setViewMode(e.newValue as any)
            break
        }
      } catch (err) {
        console.error('Failed to sync storage change', err)
      }
    }
    window.addEventListener('storage', handleStorage)
    return () => window.removeEventListener('storage', handleStorage)
  }, [])

  // Multi-select bulk helpers
  const toggleSelectBookmark = (id: string) => {
    setSelectedBms(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])
  }

  const handleBulkStar = () => {
    const list = bookmarks.map(b => selectedBms.includes(b.id) ? { ...b, starred: true } : b)
    syncBookmarks(list)
    triggerToast(`Starred ${selectedBms.length} bookmarks.`, 'success')
    setSelectedBms([])
  }

  const handleBulkMove = (catId: string) => {
    const list = bookmarks.map(b => selectedBms.includes(b.id) ? { ...b, category: catId } : b)
    syncBookmarks(list)
    const catName = categories.find(c => c.id === catId)?.name || 'No Collection'
    triggerToast(`Moved ${selectedBms.length} bookmarks to "${catName}".`, 'success')
    setSelectedBms([])
  }

  const handleBulkDelete = () => {
    const selectedList = bookmarks.filter(b => selectedBms.includes(b.id))
    syncBookmarks(bookmarks.filter(b => !selectedBms.includes(b.id)))
    syncTrash([...trashBookmarks, ...selectedList])
    triggerToast(`Moved ${selectedBms.length} bookmarks to Trash.`, 'info')
    setSelectedBms([])
  }

  const handleBulkTags = (mode: 'add' | 'replace') => {
    const input = window.prompt(
      mode === 'add'
        ? `Add tags to ${selectedBms.length} bookmark(s) (comma-separated):`
        : `Replace tags on ${selectedBms.length} bookmark(s) (comma-separated, leave blank to clear):`
    )
    if (input === null) return
    const parsed = input.split(',').map(t => t.trim().toLowerCase()).filter(Boolean)
    const list = bookmarks.map(b => {
      if (!selectedBms.includes(b.id)) return b
      if (mode === 'replace') return { ...b, tags: parsed }
      const merged = Array.from(new Set([...(b.tags || []), ...parsed]))
      return { ...b, tags: merged }
    })
    syncBookmarks(list)
    triggerToast(
      mode === 'add'
        ? `Added tags to ${selectedBms.length} bookmarks.`
        : `Replaced tags on ${selectedBms.length} bookmarks.`,
      'success'
    )
    setSelectedBms([])
  }

  // Tags aggregation
  const tagsList = useMemo(() => {
    const counts: Record<string, number> = {}
    bookmarks.forEach(bm => {
      bm.tags.forEach(tag => {
        const cleaned = tag.trim().toLowerCase()
        if (cleaned) {
          counts[cleaned] = (counts[cleaned] || 0) + 1
        }
      })
    })
    return Object.entries(counts).sort((a, b) => a[0].localeCompare(b[0]))
  }, [bookmarks])

  // Tag autocomplete suggestions helper
  const tagSuggestions = useMemo(() => {
    const parts = bmTags.split(',')
    const currentPart = parts[parts.length - 1].trim().toLowerCase()
    if (!currentPart) return []
    const typedTags = parts.slice(0, -1).map(t => t.trim().toLowerCase()).filter(Boolean)
    return tagsList
      .map(([tag]) => tag)
      .filter(tag => tag.startsWith(currentPart) && !typedTags.includes(tag))
      .slice(0, 5)
  }, [bmTags, tagsList])

  const handleSelectTagSuggestion = (suggestion: string) => {
    const parts = bmTags.split(',')
    parts[parts.length - 1] = ' ' + suggestion
    setBmTags(parts.join(',') + ', ')
  }

  // Toast Helper
  const triggerToast = (text: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = Date.now().toString()
    setToasts(prev => [...prev, { id, text, type }])
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id))
    }, 4000)
  }

  // Domain Hashing for gradient
  const getDomainGradient = (url: string) => {
    try {
      const hostname = new URL(url).hostname.replace('www.', '')
      let sum = 0
      for (let i = 0; i < hostname.length; i++) {
        sum += hostname.charCodeAt(i)
      }
      return GRADIENTS[sum % GRADIENTS.length]
    } catch (e) {
      return GRADIENTS[0]
    }
  }

  const getDomain = (url: string) => {
    try {
      return new URL(url).hostname
    } catch (e) {
      return ''
    }
  }

  // Sub-categories tree builder
  const nestedCategoriesTree = useMemo(() => {
    const roots = categories.filter(c => !c.parentId)
    const getChildren = (parentId: string): (Category & { children?: any[] })[] => {
      const children = categories.filter(c => c.parentId === parentId)
      return children.map(c => ({
        ...c,
        children: getChildren(c.id)
      }))
    }
    return roots.map(r => ({
      ...r,
      children: getChildren(r.id)
    }))
  }, [categories])

  // Filtered list
  const filteredBookmarks = useMemo(() => {
    if (currentFilter === 'sessions' || currentFilter === 'trash') return []

    let list = [...bookmarks]

    // Navigation Filters
    if (currentFilter === 'starred') {
      list = list.filter(b => b.starred)
    } else if (currentFilter === 'unread') {
      list = list.filter(b => b.unread)
    } else if (currentFilter.startsWith('tag:')) {
      const tag = currentFilter.substring(4)
      list = list.filter(b => b.tags.map(t => t.toLowerCase()).includes(tag))
    } else if (currentFilter !== 'all') {
      // Category selection, including sub-categories recursively!
      const getAllSubCategoryIds = (catId: string): string[] => {
        const children = categories.filter(c => c.parentId === catId)
        return [catId, ...children.flatMap(c => getAllSubCategoryIds(c.id))]
      }
      const allowedCategories = getAllSubCategoryIds(currentFilter)
      list = list.filter(b => allowedCategories.includes(b.category))
    }

    // Priority filter dropdown
    if (priorityFilter !== 'all') {
      list = list.filter(b => b.priority === priorityFilter)
    }

    // Search Box
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim()
      list = list.filter(b => 
        b.title.toLowerCase().includes(query) ||
        b.url.toLowerCase().includes(query) ||
        b.notes.toLowerCase().includes(query) ||
        b.tags.some(t => t.toLowerCase().includes(query))
      )
    }

    // Sorting Order
    if (sortOrder === 'date-desc') {
      list.sort((a, b) => new Date(b.dateAdded).getTime() - new Date(a.dateAdded).getTime())
    } else if (sortOrder === 'date-asc') {
      list.sort((a, b) => new Date(a.dateAdded).getTime() - new Date(b.dateAdded).getTime())
    } else if (sortOrder === 'alpha-asc') {
      list.sort((a, b) => a.title.localeCompare(b.title))
    } else if (sortOrder === 'alpha-desc') {
      list.sort((a, b) => b.title.localeCompare(a.title))
    } else if (sortOrder === 'priority-desc') {
      const map = { high: 3, medium: 2, low: 1 }
      list.sort((a, b) => map[b.priority] - map[a.priority])
    }
    // "manual" preserves the underlying bookmarks array order (used by drag-and-drop).

    // Pinned bookmarks always float to the top, preserving relative order within groups.
    list.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0))

    return list
  }, [bookmarks, currentFilter, priorityFilter, searchQuery, sortOrder, categories])

  // Diagnostic Diagnostics (Health Scan)
  const healthReport = useMemo(() => {
    const urls = bookmarks.map(b => b.url)
    const duplicates = bookmarks.filter(b => urls.filter(u => u === b.url).length > 1)
    const insecure = bookmarks.filter(b => b.url.startsWith('http://'))
    const brokenFormat = bookmarks.filter(b => {
      try {
        new URL(b.url)
        return false
      } catch (e) {
        return true
      }
    })
    const invalidSuffix = bookmarks.filter(b => {
      try {
        const urlObj = new URL(b.url)
        const parts = urlObj.hostname.split('.')
        if (parts.length < 2) return true
        const suffix = parts[parts.length - 1]
        // Must contain only letters and be between 2 and 12 chars long
        return !/^[a-zA-Z]{2,12}$/.test(suffix)
      } catch (e) {
        return true
      }
    })

    return { duplicates, insecure, brokenFormat, invalidSuffix }
  }, [bookmarks])

  // Command Palette Items Setup
  interface CommandItem {
    id: string
    title: string
    subtitle?: string
    type: 'action' | 'collection' | 'bookmark'
    handler: () => void
  }

  const commandItems = useMemo(() => {
    const items: CommandItem[] = [
      {
        id: 'cmd-add-bm',
        title: 'Add New Bookmark',
        subtitle: 'Open the dialog to add a new link',
        type: 'action',
        handler: () => {
          resetBookmarkForm()
          setIsBookmarkModalOpen(true)
        }
      },
      {
        id: 'cmd-nav-all',
        title: 'Switch to All Bookmarks',
        subtitle: 'View all saved links',
        type: 'action',
        handler: () => setCurrentFilter('all')
      },
      {
        id: 'cmd-nav-starred',
        title: 'Switch to Favorites',
        subtitle: 'View starred links',
        type: 'action',
        handler: () => setCurrentFilter('starred')
      },
      {
        id: 'cmd-nav-unread',
        title: 'Switch to Read Later',
        subtitle: 'View unread links',
        type: 'action',
        handler: () => setCurrentFilter('unread')
      },
      {
        id: 'cmd-nav-sessions',
        title: 'Switch to Tab Sessions',
        subtitle: 'View custom tab session groups',
        type: 'action',
        handler: () => setCurrentFilter('sessions')
      },
      {
        id: 'cmd-nav-trash',
        title: 'Switch to Trash Bin',
        subtitle: 'View deleted links',
        type: 'action',
        handler: () => setCurrentFilter('trash')
      }
    ]

    // Add categories
    categories.forEach(cat => {
      items.push({
        id: `cmd-cat-${cat.id}`,
        title: `Switch to collection: ${cat.name}`,
        subtitle: 'Filter workspace view',
        type: 'collection',
        handler: () => setCurrentFilter(cat.id)
      })
    })

    // Add bookmarks
    bookmarks.forEach(bm => {
      items.push({
        id: `cmd-bm-${bm.id}`,
        title: bm.title,
        subtitle: bm.url,
        type: 'bookmark',
        handler: () => {
          window.open(bm.url, '_blank')
        }
      })
    })

    return items
  }, [categories, bookmarks])

  const filteredCommandItems = useMemo(() => {
    if (!cmdQuery.trim()) {
      return commandItems.slice(0, 15)
    }
    const q = cmdQuery.toLowerCase().trim()
    return commandItems.filter(item => 
      item.title.toLowerCase().includes(q) || 
      (item.subtitle && item.subtitle.toLowerCase().includes(q))
    )
  }, [commandItems, cmdQuery])

  // Auto title fetch from url string blur
  const handleUrlBlur = () => {
    if (!bmUrl || bmTitle) return
    try {
      const host = getDomain(bmUrl)
      if (host) {
        let name = host.replace('www.', '').split('.')[0]
        name = name.charAt(0).toUpperCase() + name.slice(1)
        setBmTitle(name)
      }
    } catch (e) {}
  }

  // Bookmark Save/Edit
  const handleSaveBookmark = (e: React.FormEvent) => {
    e.preventDefault()
    if (!bmUrl || !bmTitle) {
      triggerToast('URL and Title are required.', 'error')
      return
    }

    const tags = bmTags.split(',').map(t => t.trim().toLowerCase()).filter(Boolean)

    if (editBookmarkId) {
      const list = bookmarks.map(b => b.id === editBookmarkId ? {
        ...b,
        url: bmUrl,
        title: bmTitle,
        category: bmCategory,
        priority: bmPriority,
        tags,
        notes: bmNotes,
        starred: bmStarred,
        unread: bmUnread
      } : b)
      syncBookmarks(list)
      triggerToast('Bookmark updated!', 'success')
    } else {
      const newBm: Bookmark = {
        id: 'bm-' + Date.now(),
        url: bmUrl,
        title: bmTitle,
        category: bmCategory,
        priority: bmPriority,
        tags,
        notes: bmNotes,
        starred: bmStarred,
        unread: bmUnread,
        dateAdded: new Date().toISOString()
      }
      syncBookmarks([...bookmarks, newBm])
      triggerToast('Bookmark created!', 'success')
    }

    setIsBookmarkModalOpen(false)
    resetBookmarkForm()
  }

  const resetBookmarkForm = () => {
    setEditBookmarkId(null)
    setBmUrl('')
    setBmTitle('')
    setBmCategory('')
    setBmPriority('medium')
    setBmTags('')
    setBmNotes('')
    setBmStarred(false)
    setBmUnread(false)
  }

  const resetCategoryForm = () => {
    setCatName('')
    setCatParentId('')
    setCatColor(ACCENTS[0].value)
  }

  const resetSessionForm = () => {
    setEditSessionId(null)
    setSessName('')
    setSessDesc('')
    setSessUrls([])
    setSessUrlInput('')
  }

  const openBookmarkEdit = (b: Bookmark) => {
    setEditBookmarkId(b.id)
    setBmUrl(b.url)
    setBmTitle(b.title)
    setBmCategory(b.category)
    setBmPriority(b.priority)
    setBmTags(b.tags.join(', '))
    setBmNotes(b.notes)
    setBmStarred(b.starred)
    setBmUnread(b.unread)
    setIsBookmarkModalOpen(true)
  }

  const moveToTrash = (b: Bookmark) => {
    syncBookmarks(bookmarks.filter(x => x.id !== b.id))
    syncTrash([...trashBookmarks, b])
    triggerToast('Bookmark moved to Trash.', 'info')
  }

  const restoreFromTrash = (b: Bookmark) => {
    syncTrash(trashBookmarks.filter(x => x.id !== b.id))
    syncBookmarks([...bookmarks, b])
    triggerToast('Bookmark restored.', 'success')
  }

  const deleteBookmarkPermanently = (id: string) => {
    if (confirm('Permanently delete this bookmark? This action is irreversible.')) {
      syncTrash(trashBookmarks.filter(x => x.id !== id))
      triggerToast('Bookmark deleted permanently.', 'info')
    }
  }

  // Pin toggle
  const togglePinBookmark = (id: string) => {
    const list = bookmarks.map(b => b.id === id ? { ...b, pinned: !b.pinned } : b)
    syncBookmarks(list)
  }

  // Drag-and-drop reordering (operates on the underlying bookmarks array,
  // so the new order persists across filters/sorts when in "manual" mode).
  const [dragBmId, setDragBmId] = useState<string | null>(null)
  const handleDragStart = (id: string) => setDragBmId(id)
  const handleDragEnd = () => setDragBmId(null)
  const handleDropOn = (targetId: string) => {
    if (!dragBmId || dragBmId === targetId) { setDragBmId(null); return }
    const list = [...bookmarks]
    const fromIdx = list.findIndex(b => b.id === dragBmId)
    const toIdx = list.findIndex(b => b.id === targetId)
    if (fromIdx === -1 || toIdx === -1) { setDragBmId(null); return }
    const [moved] = list.splice(fromIdx, 1)
    list.splice(toIdx, 0, moved)
    syncBookmarks(list)
    setDragBmId(null)
    if (sortOrder !== 'manual') {
      setSortOrder('manual')
      triggerToast('Switched to Manual sort to preserve your order.', 'info')
    }
  }

  // Category CRUD
  const handleSaveCategory = (e: React.FormEvent) => {
    e.preventDefault()
    if (!catName) return

    const id = 'cat-' + catName.toLowerCase().replace(/[^a-z0-9]/g, '-')
    if (categories.some(c => c.id === id)) {
      triggerToast('Category already exists!', 'error')
      return
    }

    const newCat: Category = {
      id,
      name: catName,
      color: catColor,
      parentId: catParentId || undefined
    }

    syncCategories([...categories, newCat])
    triggerToast(`Category "${catName}" created!`, 'success')
    setIsCategoryModalOpen(false)
    resetCategoryForm()
  }

  const handleDeleteCategory = (id: string) => {
    const cat = categories.find(c => c.id === id)
    if (!cat) return

    if (confirm(`Delete category "${cat.name}"? Sub-categories and bookmarks in it will become uncategorized.`)) {
      // Re-map children parentId to undefined or this category's parent
      const updatedCats = categories
        .filter(c => c.id !== id)
        .map(c => c.parentId === id ? { ...c, parentId: cat.parentId } : c)
      
      // Clear category of associated bookmarks
      const updatedBms = bookmarks.map(b => b.category === id ? { ...b, category: '' } : b)
      
      syncCategories(updatedCats)
      syncBookmarks(updatedBms)

      if (currentFilter === id) {
        setCurrentFilter('all')
      }

      triggerToast('Category removed.', 'info')
    }
  }

  // Session CRUD
  const handleAddSessUrl = () => {
    if (!sessUrlInput) return
    if (!sessUrlInput.startsWith('http://') && !sessUrlInput.startsWith('https://')) {
      triggerToast('Please provide a protocol (http:// or https://)', 'error')
      return
    }
    setSessUrls([...sessUrls, sessUrlInput])
    setSessUrlInput('')
  }

  const handleSaveSession = (e: React.FormEvent) => {
    e.preventDefault()
    if (!sessName) return
    if (sessUrls.length === 0) {
      triggerToast('Add at least one URL.', 'error')
      return
    }

    if (editSessionId) {
      syncSessions(sessions.map(s => s.id === editSessionId ? {
        ...s,
        name: sessName,
        description: sessDesc,
        urls: sessUrls
      } : s))
      triggerToast('Session updated!', 'success')
    } else {
      const newSess: TabSession = {
        id: 'sess-' + Date.now(),
        name: sessName,
        description: sessDesc,
        urls: sessUrls
      }
      syncSessions([...sessions, newSess])
      triggerToast('Tab Session created!', 'success')
    }

    setIsSessionModalOpen(false)
    resetSessionForm()
  }

  const openSessionEdit = (s: TabSession) => {
    setEditSessionId(s.id)
    setSessName(s.name)
    setSessDesc(s.description)
    setSessUrls(s.urls)
    setIsSessionModalOpen(true)
  }

  const deleteSession = (id: string) => {
    if (confirm('Are you sure you want to delete this tab session?')) {
      syncSessions(sessions.filter(s => s.id !== id))
      triggerToast('Session deleted.', 'info')
    }
  }

  const handleLaunchSession = async (sess: TabSession) => {
    triggerToast(`Opening ${sess.urls.length} tabs... Please allow popups if blocked!`, 'info')
    sess.urls.forEach(url => {
      window.open(url, '_blank')
    })
  }

  // Backup / Import JSON & HTML Parsing
  const triggerJSONExport = () => {
    const data = {
      bookmarks,
      categories,
      sessions,
      trash: trashBookmarks,
      version: '1.0.0',
      exportedAt: new Date().toISOString()
    }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `tabflow_backup_${new Date().toISOString().slice(0, 10)}.json`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    triggerToast('JSON Backup downloaded!', 'success')
  }

  // Unique ID helper for imported items
  const makeBmId = () =>
    'bm-' + Math.floor(Math.random() * 1000000) + '-' + Date.now() + '-' + Math.floor(Math.random() * 1000)

  // Normalize URLs for duplicate detection (case-insensitive host, trim trailing slash / hash)
  const normalizeUrl = (u: string) => {
    try {
      const url = new URL(u)
      const path = url.pathname.replace(/\/+$/, '') || '/'
      return (url.protocol + '//' + url.host.toLowerCase() + path + url.search).toLowerCase()
    } catch {
      return u.trim().toLowerCase().replace(/\/+$/, '')
    }
  }

  // Given a batch of incoming bookmarks + new categories, split into duplicates vs uniques
  // and either import directly or open the review dialog.
  const stageImport = (
    source: 'html' | 'json',
    newCategories: Category[],
    incoming: Bookmark[]
  ) => {
    if (incoming.length === 0 && newCategories.length === 0) {
      triggerToast('Nothing to import from that file.', 'error')
      return
    }

    const existingMap = new Map<string, Bookmark>()
    bookmarks.forEach(b => existingMap.set(normalizeUrl(b.url), b))

    const uniques: Bookmark[] = []
    const dups: PendingDupItem[] = []
    const seenInBatch = new Set<string>()

    incoming.forEach(bm => {
      const key = normalizeUrl(bm.url)
      if (seenInBatch.has(key)) return // ignore within-batch repeats
      seenInBatch.add(key)
      const existing = existingMap.get(key)
      if (existing) {
        dups.push({ incoming: bm, existing, action: 'skip' })
      } else {
        uniques.push(bm)
      }
    })

    if (dups.length === 0) {
      commitImport(newCategories, uniques, [])
      return
    }

    setPendingImport({ source, newCategories, uniqueBookmarks: uniques, duplicates: dups })
    setIsImportExportOpen(false)
    setIsDuplicateReviewOpen(true)
  }

  const commitImport = (
    newCategories: Category[],
    uniques: Bookmark[],
    keptDuplicates: Bookmark[]
  ) => {
    if (newCategories.length > 0) {
      const merged = [...categories]
      newCategories.forEach(nc => {
        if (!merged.some(c => c.id === nc.id)) merged.push(nc)
      })
      syncCategories(merged)
    }
    const toAdd = [...uniques, ...keptDuplicates].map(b => ({ ...b, id: makeBmId() }))
    if (toAdd.length > 0) {
      syncBookmarks([...bookmarks, ...toAdd])
    }
    const addedCatCount = newCategories.filter(nc => !categories.some(c => c.id === nc.id)).length
    triggerToast(
      `Imported ${toAdd.length} bookmark${toAdd.length === 1 ? '' : 's'}` +
        (addedCatCount > 0 ? ` and ${addedCatCount} folder${addedCatCount === 1 ? '' : 's'}` : '') +
        '.',
      'success'
    )
    setPendingImport(null)
    setIsDuplicateReviewOpen(false)
    setIsImportExportOpen(false)
  }

  // Parse a Netscape Bookmark File (browser HTML export) preserving nested folder tree.
  // Chrome/Firefox/Safari/Edge all emit this format with omitted closing tags, so we use
  // DOMParser to walk the DL/DT tree rather than line-based regex.
  const parseNetscapeBookmarks = (
    text: string
  ): { categories: Category[]; bookmarks: Bookmark[] } => {
    const doc = new DOMParser().parseFromString(text, 'text/html')
    const outCats: Category[] = []
    const outBms: Bookmark[] = []
    let colorIdx = 0

    const slug = (name: string) =>
      'cat-imp-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) +
      '-' + Math.floor(Math.random() * 10000)

    // Walk each DL, treating direct DT children as items (folder or link)
    const walk = (dl: Element, parentId?: string) => {
      Array.from(dl.children).forEach(child => {
        if (child.tagName !== 'DT') return
        const h3 = child.querySelector(':scope > h3')
        const a = child.querySelector(':scope > a')
        if (h3) {
          const name = (h3.textContent || 'Untitled').trim() || 'Untitled'
          const id = slug(name)
          const cat: Category = {
            id,
            name,
            color: ACCENTS[colorIdx++ % ACCENTS.length].value,
            ...(parentId ? { parentId } : {})
          }
          outCats.push(cat)
          // Nested DL is a following sibling of the H3 within this DT
          const nestedDl = child.querySelector(':scope > dl')
          if (nestedDl) walk(nestedDl, id)
        } else if (a) {
          const url = (a.getAttribute('href') || '').trim()
          if (!/^https?:\/\//i.test(url)) return
          const title = (a.textContent || url).trim() || url
          const tagsAttr = a.getAttribute('tags') || '' // Firefox export includes TAGS
          const parsedTags = tagsAttr
            ? tagsAttr.split(',').map(t => t.trim()).filter(Boolean)
            : []
          outBms.push({
            id: makeBmId(),
            title,
            url,
            category: parentId || '',
            tags: parsedTags.length > 0 ? parsedTags : ['imported'],
            notes: 'Imported from browser bookmarks.',
            priority: 'medium',
            starred: false,
            unread: false,
            dateAdded: new Date().toISOString()
          })
        }
      })
    }

    // Netscape files typically have a single top-level DL; walk them all defensively.
    const rootDls = doc.querySelectorAll('body > dl, dl')
    // Only walk root DLs (avoid double-walking nested)
    const seen = new Set<Element>()
    rootDls.forEach(dl => {
      let p: Element | null = dl.parentElement
      let isNested = false
      while (p) {
        if (p.tagName === 'DL') { isNested = true; break }
        p = p.parentElement
      }
      if (isNested || seen.has(dl)) return
      seen.add(dl)
      walk(dl)
    })

    return { categories: outCats, bookmarks: outBms }
  }

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const reader = new FileReader()

    if (file.name.endsWith('.json')) {
      reader.onload = (event) => {
        try {
          const parsed = JSON.parse(event.target?.result as string)

          if (parsed.sessions && Array.isArray(parsed.sessions)) {
            const merged = [...sessions]
            parsed.sessions.forEach((s: TabSession) => {
              if (!merged.some(x => x.id === s.id)) merged.push(s)
            })
            syncSessions(merged)
          }

          const incomingCats: Category[] =
            parsed.categories && Array.isArray(parsed.categories)
              ? parsed.categories.filter((c: Category) => !categories.some(x => x.id === c.id))
              : []

          if (parsed.bookmarks && Array.isArray(parsed.bookmarks)) {
            stageImport('json', incomingCats, parsed.bookmarks as Bookmark[])
          } else {
            triggerToast('Invalid JSON backup file.', 'error')
          }
        } catch {
          triggerToast('Error parsing JSON backup file.', 'error')
        }
      }
      reader.readAsText(file)
    } else if (file.name.endsWith('.html') || file.name.endsWith('.htm')) {
      reader.onload = (event) => {
        try {
          const text = event.target?.result as string
          const { categories: parsedCats, bookmarks: parsedBms } = parseNetscapeBookmarks(text)
          stageImport('html', parsedCats, parsedBms)
        } catch {
          triggerToast('Error parsing HTML bookmarks file.', 'error')
        }
      }
      reader.readAsText(file)
    } else {
      triggerToast('Unsupported file type. Use .html or .json.', 'error')
    }

    // reset input so re-uploading the same file re-triggers change
    e.target.value = ''
  }

  // Export bookmarks in Netscape Bookmark File Format so the file can be re-imported
  // by any browser (Chrome/Firefox/Safari/Edge).
  const triggerHTMLExport = () => {
    if (bookmarks.length === 0) {
      triggerToast('No bookmarks available to export.', 'error')
      return
    }

    const escapeHtml = (s: string) =>
      s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

    const toEpoch = (iso: string) => {
      const t = Date.parse(iso)
      return Number.isNaN(t) ? Math.floor(Date.now() / 1000) : Math.floor(t / 1000)
    }

    // Build category tree from parentId links
    const byParent = new Map<string, Category[]>()
    categories.forEach(c => {
      const key = c.parentId || ''
      if (!byParent.has(key)) byParent.set(key, [])
      byParent.get(key)!.push(c)
    })

    const renderCategory = (cat: Category, indent: string): string => {
      const catBms = bookmarks.filter(b => b.category === cat.id)
      const kids = byParent.get(cat.id) || []
      const inner: string[] = []
      kids.forEach(k => inner.push(renderCategory(k, indent + '    ')))
      catBms.forEach(b => {
        const add = toEpoch(b.dateAdded)
        const tagsAttr = b.tags.length > 0 ? ` TAGS="${escapeHtml(b.tags.join(','))}"` : ''
        inner.push(
          `${indent}    <DT><A HREF="${escapeHtml(b.url)}" ADD_DATE="${add}"${tagsAttr}>${escapeHtml(b.title)}</A>`
        )
      })
      return (
        `${indent}<DT><H3>${escapeHtml(cat.name)}</H3>\n` +
        `${indent}<DL><p>\n` +
        inner.join('\n') +
        `\n${indent}</DL><p>`
      )
    }

    const rootCats = byParent.get('') || []
    const uncategorized = bookmarks.filter(b => !b.category || !categories.some(c => c.id === b.category))

    const body: string[] = []
    rootCats.forEach(c => body.push(renderCategory(c, '    ')))
    uncategorized.forEach(b => {
      const add = toEpoch(b.dateAdded)
      const tagsAttr = b.tags.length > 0 ? ` TAGS="${escapeHtml(b.tags.join(','))}"` : ''
      body.push(
        `    <DT><A HREF="${escapeHtml(b.url)}" ADD_DATE="${add}"${tagsAttr}>${escapeHtml(b.title)}</A>`
      )
    })

    const html =
      `<!DOCTYPE NETSCAPE-Bookmark-file-1>\n` +
      `<!-- This is an automatically generated file.\n` +
      `     It will be read and overwritten.\n` +
      `     DO NOT EDIT! -->\n` +
      `<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">\n` +
      `<TITLE>Bookmarks</TITLE>\n` +
      `<H1>Bookmarks</H1>\n` +
      `<DL><p>\n` +
      body.join('\n') +
      `\n</DL><p>\n`

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `tabflow_bookmarks_${new Date().toISOString().slice(0, 10)}.html`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    triggerToast('Browser-compatible HTML exported!', 'success')
  }

  // Bulk Import Extractor
  const handleBulkImport = () => {
    if (!bulkInput) return
    const urlRegex = /(https?:\/\/[^\s]+)/g
    const foundUrls = bulkInput.match(urlRegex) || []

    if (foundUrls.length === 0) {
      triggerToast('No valid URLs found in text.', 'error')
      return
    }

    const newBms: Bookmark[] = foundUrls.map(url => {
      let host = getDomain(url)
      let title = host ? host.replace('www.', '').split('.')[0] : url
      title = title.charAt(0).toUpperCase() + title.slice(1)

      return {
        id: 'bm-' + Math.floor(Math.random() * 100000) + '-' + Date.now(),
        title,
        url,
        category: bulkCategory,
        tags: ['bulk-import'],
        notes: 'Bulk pasted link.',
        priority: 'medium',
        starred: false,
        unread: false,
        dateAdded: new Date().toISOString()
      }
    })

    syncBookmarks([...bookmarks, ...newBms])
    triggerToast(`Bulk imported ${newBms.length} links!`, 'success')
    setBulkInput('')
    setIsImportExportOpen(false)
  }

  // Diagnostics Fixes
  const clearDuplicateBookmarks = () => {
    const uniques: Record<string, boolean> = {}
    const list = bookmarks.filter(b => {
      if (uniques[b.url]) return false
      uniques[b.url] = true
      return true
    })
    syncBookmarks(list)
    triggerToast('Removed duplicate bookmarks.', 'success')
  }

  const upgradeInsecureLinks = () => {
    const list = bookmarks.map(b => {
      if (b.url.startsWith('http://')) {
        return { ...b, url: b.url.replace('http://', 'https://') }
      }
      return b
    })
    syncBookmarks(list)
    triggerToast('Upgraded insecure HTTP links to HTTPS.', 'success')
  }

  // Virtual connectivity check simulation
  const runMockConnectivityCheck = async () => {
    if (bookmarks.length === 0) {
      triggerToast('No bookmarks to check connectivity for.', 'error')
      return
    }
    setIsScanningConnectivity(true)
    setMockScanResults({})

    // Initialize all to idle status
    const initialResults: typeof mockScanResults = {}
    bookmarks.forEach(b => {
      initialResults[b.id] = { status: 'idle' }
    })
    setMockScanResults(initialResults)

    for (let i = 0; i < bookmarks.length; i++) {
      const bm = bookmarks[i]
      
      // Update this bookmark state to checking
      setMockScanResults(prev => ({
        ...prev,
        [bm.id]: { status: 'checking' }
      }))

      // Simulated network delay
      await new Promise(resolve => setTimeout(resolve, 100 + Math.random() * 200))

      let status: 'online' | 'offline' | 'error' = 'online'
      let code = 200
      let message = 'OK'
      const latency = Math.round(40 + Math.random() * 160)

      const isMalformed = healthReport.brokenFormat.some(b => b.id === bm.id)
      const isInvalidSuffix = healthReport.invalidSuffix.some(b => b.id === bm.id)
      const isInsecure = healthReport.insecure.some(b => b.id === bm.id)

      if (isMalformed) {
        status = 'error'
        code = 400
        message = 'Malformed URL structure'
      } else if (isInvalidSuffix) {
        status = 'error'
        code = 404
        message = 'Host not resolved (invalid TLD)'
      } else if (isInsecure) {
        // Insecure URLs have a higher chance of connection failure simulation
        const rand = Math.random()
        if (rand < 0.20) {
          status = 'offline'
          code = 404
          message = 'Not Found'
        } else {
          status = 'online'
          code = 200
          message = 'OK (Insecure)'
        }
      } else {
        // Standard HTTPS simulations: 90% success, 7% 404/Offline, 3% network timeout error
        const rand = Math.random()
        if (rand < 0.07) {
          status = 'offline'
          code = 404
          message = 'Not Found'
        } else if (rand < 0.10) {
          status = 'error'
          code = 504
          message = 'Timeout'
        }
      }

      setMockScanResults(prev => ({
        ...prev,
        [bm.id]: { status, code, message, latency }
      }))
    }

    setIsScanningConnectivity(false)
    triggerToast('Virtual connectivity check finished.', 'success')
  }

  // Prune offline & broken bookmarks
  const deleteOfflineBookmarks = () => {
    const offlineIds = bookmarks.filter(b => {
      const res = mockScanResults[b.id]
      return res && (res.status === 'offline' || res.status === 'error')
    }).map(b => b.id)

    if (offlineIds.length === 0) {
      triggerToast('No offline or broken bookmarks found to prune.', 'info')
      return
    }

    const updated = bookmarks.filter(b => !offlineIds.includes(b.id))
    syncBookmarks(updated)

    // Clear deleted items from mock connectivity state
    setMockScanResults(prev => {
      const next = { ...prev }
      offlineIds.forEach(id => delete next[id])
      return next
    })

    triggerToast(`Successfully pruned ${offlineIds.length} broken/offline links.`, 'success')
  }

  // Markdown exporter
  const triggerMarkdownExport = () => {
    if (bookmarks.length === 0) {
      triggerToast('No bookmarks available to export.', 'error')
      return
    }

    let mdContent = `# Bookmark Export - ${new Date().toLocaleDateString()}\n\n`
    mdContent += `Exported total of **${bookmarks.length}** bookmarks grouped by collection folders.\n\n`

    // Find uncategorized bookmarks
    const uncategorized = bookmarks.filter(b => !b.category || !categories.some(c => c.id === b.category))

    // Process categories
    categories.forEach(cat => {
      const catBookmarks = bookmarks.filter(b => b.category === cat.id)
      if (catBookmarks.length > 0) {
        mdContent += `## ${cat.name}\n\n`
        catBookmarks.forEach(b => {
          // Format tags: #tag1 #tag2
          const tagsStr = b.tags.length > 0 ? ' ' + b.tags.map(t => `#${t.trim()}`).join(' ') : ''
          const notesStr = b.notes ? ` - *${b.notes.trim()}*` : ''
          mdContent += `- [${b.title}](${b.url})${tagsStr}${notesStr}\n`
        })
        mdContent += `\n`
      }
    })

    // Uncategorized
    if (uncategorized.length > 0) {
      mdContent += `## Uncategorized\n\n`
      uncategorized.forEach(b => {
        const tagsStr = b.tags.length > 0 ? ' ' + b.tags.map(t => `#${t.trim()}`).join(' ') : ''
        const notesStr = b.notes ? ` - *${b.notes.trim()}*` : ''
        mdContent += `- [${b.title}](${b.url})${tagsStr}${notesStr}\n`
      })
      mdContent += `\n`
    }

    const blob = new Blob([mdContent], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `tabflow_bookmarks_${new Date().toISOString().slice(0, 10)}.md`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    triggerToast('Markdown document exported successfully!', 'success')
  }

  // Recursive rendering helper for sidebar nested folder collection tree
  const renderSidebarTree = (nodes: any[], depth = 0) => {
    return nodes.map(cat => {
      const count = bookmarks.filter(b => b.category === cat.id).length
      const isActive = currentFilter === cat.id

      return (
        <div key={cat.id} className="flex flex-col">
          <div 
            onClick={() => setCurrentFilter(cat.id)} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setCurrentFilter(cat.id); } }}
            className={cn(
              "group h-8 flex items-center justify-between pr-2 rounded-md cursor-pointer transition-colors text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring",
              isActive
                ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground"
            )}
            style={{ 
              paddingLeft: `${depth * 12 + 8}px`
            }}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: cat.color }}></span>
              <span className="truncate">{cat.name}</span>
            </div>
            <div className="flex items-center gap-1">
              <span className={cn(
                "text-[11px] tabular-nums transition-opacity",
                isActive ? "text-sidebar-accent-foreground/70" : "text-muted-foreground group-hover:opacity-0"
              )}>{count}</span>
              <button 
                onClick={(e) => {
                  e.stopPropagation()
                  handleDeleteCategory(cat.id)
                }}
                className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-red-500 p-0.5 rounded transition-opacity"
                title="Delete collection"
                aria-label={`Delete collection ${cat.name}`}
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          </div>
          {cat.children && cat.children.length > 0 && (
            <div className="mt-0.5">
              {renderSidebarTree(cat.children, depth + 1)}
            </div>
          )}
        </div>
      )
    })
  }

  // Skeleton Screen renderers
  const renderSkeletonList = () => (
    <div className="border border-border rounded-xl overflow-hidden divide-y divide-zinc-200 dark:divide-zinc-900 bg-white/20 dark:bg-zinc-950/25">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="p-4 flex items-center justify-between gap-6">
          <div className="flex items-center gap-4 flex-grow">
            <div className="w-1.5 h-6 rounded bg-zinc-200 dark:bg-zinc-900 animate-pulse shrink-0"></div>
            <div className="w-5 h-5 rounded bg-zinc-200 dark:bg-zinc-900 animate-pulse shrink-0"></div>
            <div className="w-full space-y-2">
              <div className="h-4 bg-zinc-200 dark:bg-zinc-900 rounded animate-pulse w-1/3"></div>
              <div className="h-3 bg-zinc-200 dark:bg-zinc-900 rounded animate-pulse w-1/2"></div>
            </div>
          </div>
          <div className="h-4 bg-zinc-200 dark:bg-zinc-900 rounded animate-pulse w-16 shrink-0"></div>
        </div>
      ))}
    </div>
  )

  const renderSkeletonHeadlines = () => (
    <div className="border border-border rounded-xl overflow-hidden divide-y divide-zinc-200 dark:divide-zinc-900 bg-white/10 dark:bg-zinc-950/15">
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="px-5 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-grow">
            <div className="w-4 h-4 rounded bg-zinc-200 dark:bg-zinc-900 animate-pulse shrink-0"></div>
            <div className="h-3.5 bg-zinc-200 dark:bg-zinc-900 rounded animate-pulse w-1/2"></div>
          </div>
          <div className="h-3 bg-zinc-200 dark:bg-zinc-900 rounded animate-pulse w-12 shrink-0"></div>
        </div>
      ))}
    </div>
  )

  const renderSkeletonMoodboard = () => (
    <div className="columns-1 md:columns-2 lg:columns-3 gap-6 space-y-6">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="break-inside-avoid bg-white/30 dark:bg-zinc-950/40 border border-border rounded-xl p-5 flex flex-col h-[160px] justify-between">
          <div>
            <div className="flex items-center gap-3 mb-3">
              <div className="w-8 h-8 rounded bg-zinc-200 dark:bg-zinc-900 animate-pulse shrink-0"></div>
              <div className="w-full space-y-2">
                <div className="h-4 bg-zinc-200 dark:bg-zinc-900 rounded animate-pulse w-2/3"></div>
                <div className="h-3 bg-zinc-200 dark:bg-zinc-900 rounded animate-pulse w-1/3"></div>
              </div>
            </div>
            <div className="h-10 bg-zinc-200/50 dark:bg-zinc-900/40 rounded-lg animate-pulse w-full"></div>
          </div>
          <div className="h-3 bg-zinc-200 dark:bg-zinc-900 rounded animate-pulse w-1/4 mt-3"></div>
        </div>
      ))}
    </div>
  )

  // Root styling dynamically configured via theme drawer
  const appStyles = {
    '--accent-color': theme.accent,
    '--glass-blur': `${theme.blur}px`,
    '--glass-opacity': theme.opacity
  } as React.CSSProperties

  return (
    <SidebarProvider
      defaultOpen
      style={appStyles as React.CSSProperties}
      className="bg-background text-foreground font-sans selection:bg-indigo-600/30 selection:text-indigo-200"
    >
      {/* Offline banner */}
      {isOffline && (
        <div className="pointer-events-none fixed top-4 left-1/2 z-50 w-[92%] max-w-md -translate-x-1/2 rounded-xl border border-amber-500/30 bg-popover/95 p-3.5 shadow-lg backdrop-blur-md">
          <div className="flex items-start gap-3">
            <WifiOff className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
            <div className="flex-1 space-y-1">
              <h5 className="text-xs font-bold text-foreground">Network Offline</h5>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                The app is disconnected. Live link validation is paused until you're back online.
              </p>
            </div>
          </div>
        </div>
      )}

      <AppSidebar
        bookmarks={bookmarks}
        sessionsCount={sessions.length}
        trashCount={trashBookmarks.length}
        currentFilter={currentFilter}
        setCurrentFilter={setCurrentFilter}
        categoriesTree={nestedCategoriesTree}
        categoriesCount={categories.length}
        onCreateCategory={() => setIsCategoryModalOpen(true)}
        onDeleteCategory={handleDeleteCategory}
        onReorderCategories={(orderedRootIds) => {
          // Reorder root categories by given id order; keep children (non-root) in place.
          const byId = new Map(categories.map((c) => [c.id, c]))
          const orderedRoots = orderedRootIds
            .map((id) => byId.get(id))
            .filter((c): c is Category => !!c && !c.parentId)
          const children = categories.filter((c) => c.parentId)
          syncCategories([...orderedRoots, ...children])
        }}
        onReorderChildren={(parentId, orderedChildIds) => {
          // Reorder children of a given parent; keep everything else in place.
          const byId = new Map(categories.map((c) => [c.id, c]))
          const orderedChildren = orderedChildIds
            .map((id) => byId.get(id))
            .filter((c): c is Category => !!c && c.parentId === parentId)
          const rest = categories.filter(
            (c) => c.parentId !== parentId,
          )
          syncCategories([...rest, ...orderedChildren])
        }}
        tagsList={tagsList}
        isOffline={isOffline}
      />

      {/* Main Panel Content */}
      <SidebarInset className="min-w-0 overflow-hidden">
        {/* Main Header */}
        <header className="sticky top-0 z-20 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 md:gap-4 border-b border-border bg-background/80 px-4 md:px-6 py-3 backdrop-blur-md shrink-0">
          <div className="flex items-center gap-2 w-full md:max-w-md">
            <SidebarTrigger className="shrink-0" />
            <div className="w-full relative">
              <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title, URL, tags, or description..."
                aria-label="Search bookmarks"
                className="w-full h-9 rounded-md border border-input bg-background pl-9 pr-3 text-sm placeholder:text-muted-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2 w-full md:flex-1 justify-end min-w-0">
            <Button
              variant="outline" 
              size="sm" 
              onClick={() => setIsCustomizerOpen(true)} 
              title="Theme settings"
              className="border-border hover:bg-accent text-foreground/80 hover:text-foreground transition-colors"
            >
              <Sliders className="w-4 h-4" />
              <span className="hidden sm:inline">Theme Presets</span>
            </Button>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => setIsDiagnosticsOpen(true)} 
              title="Health scanner"
              className="border-border hover:bg-accent text-foreground/80 hover:text-foreground transition-colors"
            >
              <AlertTriangle className={cn("w-4 h-4", (healthReport.duplicates.length > 0 || healthReport.insecure.length > 0) && "text-amber-500")} />
              <span className="hidden sm:inline">Diagnostics</span>
            </Button>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => setIsImportExportOpen(true)}
              className="border-border hover:bg-accent text-foreground/80 hover:text-foreground transition-colors"
            >
              <Import className="w-4 h-4" />
              <span className="hidden sm:inline">Backup & Import</span>
            </Button>
            <Button 
              variant="secondary" 
              size="sm" 
              onClick={() => {
                setEditSessionId(null)
                setSessName('')
                setSessDesc('')
                setSessUrls([])
                setIsSessionModalOpen(true)
              }}
              className="bg-zinc-200 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-100 hover:bg-zinc-300 dark:hover:bg-zinc-700 transition-colors border border-zinc-200/50 dark:border-zinc-700/50"
            >
              <Layers className="w-4 h-4" />
              <span className="hidden sm:inline">Add Session</span>
            </Button>
            <Button size="sm" onClick={() => {
              resetBookmarkForm()
              setIsBookmarkModalOpen(true)
            }} className="bg-indigo-600 hover:bg-indigo-500 text-white font-medium shadow-sm transition-all duration-200 hover:shadow-indigo-500/20">
              <Plus className="w-4 h-4" />
              <span>Add Link</span>
            </Button>
          </div>
        </header>

        {/* Dashboard workspace body */}
        <div className={cn(
          "p-4 md:p-8 flex-grow overflow-y-auto space-y-6 md:space-y-8 transition-colors duration-300",
          selectedBms.length > 0 ? "pb-56 md:pb-32" : "pb-8"
        )}>
          {/* Quick Info statistics widget */}
          {currentFilter !== 'sessions' && currentFilter !== 'trash' && (
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-card border border-border rounded-xl p-5 flex items-center gap-4 hover:border-border/80 transition-all duration-300 shadow-sm">
                <div className="w-12 h-12 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                  <Globe className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-2xl font-bold font-mono text-zinc-900 dark:text-zinc-100">{bookmarks.length}</div>
                  <div className="text-[11px] uppercase font-bold text-zinc-400 dark:text-zinc-500 tracking-wider">Total Links</div>
                </div>
              </div>
              <div className="bg-card border border-border rounded-xl p-5 flex items-center gap-4 hover:border-border/80 transition-all duration-300 shadow-sm">
                <div className="w-12 h-12 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                  <Star className="w-5 h-5 fill-amber-500/10 dark:fill-amber-400/10" />
                </div>
                <div>
                  <div className="text-2xl font-bold font-mono text-zinc-900 dark:text-zinc-100">{bookmarks.filter(b => b.starred).length}</div>
                  <div className="text-[11px] uppercase font-bold text-zinc-400 dark:text-zinc-500 tracking-wider">Favorites</div>
                </div>
              </div>
              <div className="bg-card border border-border rounded-xl p-5 flex items-center gap-4 hover:border-border/80 transition-all duration-300 shadow-sm">
                <div className="w-12 h-12 rounded-lg bg-cyan-500/10 border border-cyan-500/20 text-cyan-600 dark:text-cyan-400 flex items-center justify-center">
                  <Clock className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-2xl font-bold font-mono text-zinc-900 dark:text-zinc-100">{bookmarks.filter(b => b.unread).length}</div>
                  <div className="text-[11px] uppercase font-bold text-zinc-400 dark:text-zinc-500 tracking-wider">Read Later</div>
                </div>
              </div>
              <div className="bg-card border border-border rounded-xl p-5 flex items-center gap-4 hover:border-border/80 transition-all duration-300 shadow-sm">
                <div className="w-12 h-12 rounded-lg bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 flex items-center justify-center">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-2xl font-bold font-mono text-zinc-900 dark:text-zinc-100">{bookmarks.filter(b => b.priority === 'high').length}</div>
                  <div className="text-[11px] uppercase font-bold text-zinc-400 dark:text-zinc-500 tracking-wider">High Priority</div>
                </div>
              </div>
            </section>
          )}

          {/* Filtering and view controls header */}
          <div className="flex flex-col md:flex-row gap-4 items-start md:items-center justify-between">
            <h2 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
              {currentFilter === 'all' && 'All Bookmarks'}
              {currentFilter === 'starred' && 'Favorites'}
              {currentFilter === 'unread' && 'Read Later'}
              {currentFilter === 'sessions' && 'Tab Sessions'}
              {currentFilter === 'trash' && 'Trash Bin'}
              {currentFilter === 'live-tabs' && '⚡ Live Open Tabs'}
              {currentFilter.startsWith('tag:') && `#${currentFilter.substring(4)}`}
              {currentFilter !== 'all' && currentFilter !== 'starred' && currentFilter !== 'unread' && currentFilter !== 'sessions' && currentFilter !== 'trash' && currentFilter !== 'live-tabs' && !currentFilter.startsWith('tag:') && (
                categories.find(c => c.id === currentFilter)?.name || 'Bookmarks'
              )}
            </h2>

            <div className="flex items-center gap-3 w-full md:w-auto justify-end">
              {/* Trash recovery items */}
              {currentFilter === 'trash' && trashBookmarks.length > 0 && (
                <Button 
                  variant="destructive" 
                  size="sm" 
                  onClick={() => {
                    if (confirm('Permanently delete all bookmarks in trash?')) {
                      syncTrash([])
                      triggerToast('Trash bin cleared.', 'info')
                    }
                  }}
                  className="bg-red-600 hover:bg-red-500 dark:bg-red-950/50 dark:hover:bg-red-900 text-white dark:text-red-400 border border-transparent dark:border-red-900/20"
                >
                  <Trash className="w-4 h-4" />
                  <span>Empty Trash Bin</span>
                </Button>
              )}

              {currentFilter !== 'sessions' && currentFilter !== 'trash' && (
                <>
                  <select 
                    value={priorityFilter}
                    onChange={(e) => setPriorityFilter(e.target.value)}
                    className="h-8 text-xs bg-white dark:bg-zinc-900 border border-border rounded px-2 text-zinc-800 dark:text-zinc-300 outline-none focus:border-zinc-400 dark:focus:border-zinc-700 transition-colors"
                  >
                    <option value="all">All Priorities</option>
                    <option value="high">High Priority</option>
                    <option value="medium">Medium Priority</option>
                    <option value="low">Low Priority</option>
                  </select>

                  <select 
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value)}
                    className="h-8 text-xs bg-white dark:bg-zinc-900 border border-border rounded px-2 text-zinc-800 dark:text-zinc-300 outline-none focus:border-zinc-400 dark:focus:border-zinc-700 transition-colors"
                  >
                    <option value="date-desc">Newest Added</option>
                    <option value="date-asc">Oldest Added</option>
                    <option value="alpha-asc">Title A-Z</option>
                    <option value="alpha-desc">Title Z-A</option>
                    <option value="priority-desc">Priority High-Low</option>
                    <option value="manual">Manual (Drag to reorder)</option>
                  </select>
                </>
              )}

              {/* View switches */}
              <div className="flex border border-border bg-zinc-100 dark:bg-zinc-950 p-0.5 rounded transition-colors">
                <button 
                  onClick={() => setViewMode('list')}
                  className={cn(
                    "p-1.5 rounded text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 transition-all duration-200", 
                    viewMode === 'list' && "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-sm"
                  )}
                  title="List View"
                >
                  <List className="w-4 h-4" />
                </button>
                <button 
                  onClick={() => setViewMode('headlines')}
                  className={cn(
                    "p-1.5 rounded text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 transition-all duration-200", 
                    viewMode === 'headlines' && "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-sm"
                  )}
                  title="Compact Headlines"
                >
                  <BookOpen className="w-4 h-4" />
                </button>
                <button 
                  onClick={() => setViewMode('moodboard')}
                  className={cn(
                    "p-1.5 rounded text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 transition-all duration-200", 
                    viewMode === 'moodboard' && "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-sm"
                  )}
                  title="Creative Moodboard"
                >
                  <Sparkles className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Tab Sessions View */}
          {currentFilter === 'sessions' && (
            <div key={currentFilter} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {sessions.length === 0 ? (
                <div className="col-span-full border border-border border-dashed rounded-xl p-12 text-center text-zinc-500">
                  <Layers className="w-12 h-12 mx-auto text-zinc-400 dark:text-zinc-700 mb-3" />
                  <h4 className="font-semibold text-zinc-600 dark:text-zinc-400">No Tab Sessions Created</h4>
                  <p className="text-xs max-w-xs mx-auto mt-1 text-zinc-400 dark:text-zinc-500">Group your resource links together to launch them all with a single click.</p>
                </div>
              ) : (
                sessions.map((sess, index) => (
                  <Card 
                    key={sess.id} 
                    className="relative overflow-hidden flex flex-col card-hover-effect animate-fade-in-slide border-border bg-white/70 dark:bg-zinc-950/60"
                    style={{ animationDelay: `${index * 40}ms` }}
                  >
                    <CardHeader className="pb-3 border-b border-border bg-zinc-100/10 dark:bg-zinc-950/20">
                      <div className="flex justify-between items-start gap-4">
                        <div className="min-w-0">
                          <CardTitle className="text-base truncate text-zinc-900 dark:text-zinc-100">{sess.name}</CardTitle>
                          <CardDescription className="text-xs mt-1 truncate text-zinc-500 dark:text-zinc-400">{sess.description || 'No description'}</CardDescription>
                        </div>
                        <div className="flex shrink-0 gap-1.5">
                          <button 
                            onClick={() => openSessionEdit(sess)}
                            className="p-1.5 hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 rounded transition-colors"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button 
                            onClick={() => deleteSession(sess.id)}
                            className="p-1.5 hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-500 dark:text-zinc-400 hover:text-red-500 dark:hover:text-red-400 rounded transition-colors"
                          >
                            <Trash className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="py-4 flex-grow">
                      <div className="text-[11px] text-zinc-405 dark:text-zinc-400 font-semibold mb-2">URLs in Session ({sess.urls.length})</div>
                      <div className="space-y-1.5 max-h-32 overflow-y-auto pr-1">
                        {sess.urls.map((url, i) => (
                          <div key={i} className="flex items-center gap-1.5 text-xs text-zinc-500 font-mono truncate">
                            <span className="text-[9px] text-zinc-400 dark:text-zinc-700 font-bold">{i+1}.</span>
                            <a href={url} target="_blank" className="hover:underline hover:text-indigo-600 dark:hover:text-indigo-400 truncate">{url}</a>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                    <CardFooter className="pt-0 border-t border-border bg-zinc-100/10 dark:bg-zinc-950/20 p-4">
                      <Button size="sm" className="w-full gap-2 bg-indigo-600 hover:bg-indigo-500 text-white" onClick={() => launchSession(sess)}>
                        <Play className="w-3.5 h-3.5 text-white fill-white" />
                        <span>Launch Session</span>
                      </Button>
                    </CardFooter>
                  </Card>
                ))
              )}
            </div>
          )}

          {/* Recycle Bin Trash View */}
          {currentFilter === 'trash' && (
            <div key={currentFilter} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {trashBookmarks.length === 0 ? (
                <div className="col-span-full border border-border border-dashed rounded-xl p-12 text-center text-zinc-500">
                  <Trash className="w-12 h-12 mx-auto text-zinc-400 dark:text-zinc-700 mb-3" />
                  <h4 className="font-semibold text-zinc-600 dark:text-zinc-400">Trash Bin is Empty</h4>
                  <p className="text-xs max-w-xs mx-auto mt-1 text-zinc-500 dark:text-zinc-400">Links you delete from your collection will appear here for temporary review.</p>
                </div>
              ) : (
                trashBookmarks.map((bm, index) => {
                  const domain = getDomain(bm.url)
                  return (
                    <Card 
                      key={bm.id} 
                      className="relative overflow-hidden flex flex-col justify-between p-5 min-h-[140px] card-hover-effect animate-fade-in-slide border-border bg-white/70 dark:bg-zinc-950/60"
                      style={{ animationDelay: `${index * 40}ms` }}
                    >
                      <div>
                        <div className="flex justify-between items-start gap-4">
                          <div className="min-w-0">
                            <div className="text-xs text-zinc-400 dark:text-zinc-500 font-mono mb-1">{domain}</div>
                            <h4 className="font-semibold text-zinc-800 dark:text-zinc-200 text-sm truncate text-zinc-900 dark:text-zinc-100" title={bm.title}>{bm.title}</h4>
                          </div>
                          <div className="flex shrink-0 gap-1">
                            <Button 
                              variant="outline" 
                              size="sm" 
                              onClick={() => restoreFromTrash(bm)}
                              className="px-2.5 h-7 text-xs border-border hover:bg-accent text-foreground/80"
                            >
                              Restore
                            </Button>
                            <Button 
                              variant="destructive" 
                              size="sm" 
                              onClick={() => deleteBookmarkPermanently(bm.id)}
                              className="px-2 h-7 text-xs bg-red-600 hover:bg-red-500 dark:bg-red-950/50 dark:hover:bg-red-900 text-white dark:text-red-400 border border-transparent dark:border-red-900/20"
                            >
                              Purge
                            </Button>
                          </div>
                        </div>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-2 line-clamp-2">{bm.notes || 'No description.'}</p>
                      </div>
                    </Card>
                  )
                })
              )}
            </div>
          )}

          {/* Skeleton Screen Loading State */}
          {isLoading && currentFilter !== 'sessions' && currentFilter !== 'trash' && (
            <>
              {viewMode === 'list' && renderSkeletonList()}
              {viewMode === 'headlines' && renderSkeletonHeadlines()}
              {viewMode === 'moodboard' && renderSkeletonMoodboard()}
            </>
          )}

          {/* Bookmarks Filter view ports */}
          {!isLoading && currentFilter !== 'sessions' && currentFilter !== 'trash' && (
            <>
              {filteredBookmarks.length === 0 ? (
                <div className="border border-border border-dashed rounded-xl p-16 text-center text-zinc-500">
                  <Globe className="w-12 h-12 mx-auto text-zinc-400 dark:text-zinc-700 mb-3" />
                  <h4 className="font-semibold text-zinc-600 dark:text-zinc-400">No Bookmarks Found</h4>
                  <p className="text-xs max-w-xs mx-auto mt-1 text-zinc-500 dark:text-zinc-400">Create a new bookmark or adjust search criteria to see matching results.</p>
                </div>
              ) : (
                <>
                  {/* List view mode */}
                  {viewMode === 'list' && (
                    <div key={`${currentFilter}-${searchQuery}-${priorityFilter}-${sortOrder}`} className="border border-border rounded-xl overflow-hidden divide-y divide-zinc-200 dark:divide-zinc-900 bg-white/20 dark:bg-zinc-950/25">
                      {filteredBookmarks.map((bm, index) => {
                        const domain = getDomain(bm.url)
                        const cat = categories.find(c => c.id === bm.category)
                        return (
                          <div 
                            key={bm.id} 
                            className="p-4 flex items-center justify-between gap-6 hover:bg-zinc-100/50 dark:hover:bg-zinc-900/20 group transition-all duration-200 animate-fade-in-slide"
                            style={{ animationDelay: `${index * 40}ms` }}
                          >
                            <div className="flex items-center gap-4 min-w-0 flex-grow">
                              <div className="w-1.5 h-6 rounded-full shrink-0" style={{ backgroundColor: cat ? cat.color : '#4f46e5' }}></div>
                              <input 
                                type="checkbox"
                                checked={selectedBms.includes(bm.id)}
                                onChange={() => toggleSelectBookmark(bm.id)}
                                className="w-4 h-4 accent-indigo-600 rounded bg-white dark:bg-zinc-900 border-border shrink-0 cursor-pointer"
                              />
                              <img 
                                src={`https://www.google.com/s2/favicons?sz=64&domain=${domain}`} 
                                alt="" 
                                className="w-5 h-5 object-contain"
                                onError={(e) => { e.currentTarget.style.display = 'none' }}
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-3">
                                  <a href={bm.url} target="_blank" className="font-semibold text-sm hover:text-indigo-600 dark:hover:text-indigo-400 hover:underline truncate text-zinc-900 dark:text-zinc-100">{bm.title}</a>
                                  {bm.unread && <Badge variant="default" className="text-[8px] px-1 py-0 h-4 shrink-0 bg-indigo-600 text-white">To Read</Badge>}
                                </div>
                                <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5 max-w-2xl">{bm.notes || bm.url}</div>
                              </div>
                            </div>

                            <div className="flex items-center shrink-0 gap-6">
                              <div className="hidden lg:flex flex-wrap gap-1.5 max-w-xs">
                                {bm.tags.map(t => (
                                  <span key={t} className="text-[10px] text-zinc-400 dark:text-zinc-500">#{t}</span>
                                ))}
                              </div>

                              <div className="flex items-center gap-2">
                                <div className={cn(
                                  "w-2 h-2 rounded-full",
                                  bm.priority === 'high' && "bg-red-500",
                                  bm.priority === 'medium' && "bg-amber-500",
                                  bm.priority === 'low' && "bg-emerald-500"
                                )}></div>
                                <span className="text-[10px] uppercase text-zinc-500 dark:text-zinc-500 font-bold font-mono">{bm.priority}</span>
                              </div>

                              {/* Action buttons */}
                              <div className="flex gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                                <button onClick={() => {
                                  const list = bookmarks.map(b => b.id === bm.id ? { ...b, starred: !b.starred } : b)
                                  syncBookmarks(list)
                                }} className="p-1 hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-400 hover:text-amber-500 rounded transition-colors">
                                  <Star className={cn("w-3.5 h-3.5", bm.starred && "text-amber-500 dark:text-amber-400 fill-amber-500/20 dark:fill-amber-400/20")} />
                                </button>
                                <button onClick={() => openBookmarkEdit(bm)} className="p-1 hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-200 rounded transition-colors">
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button onClick={() => moveToTrash(bm)} className="p-1 hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-400 hover:text-red-500 rounded transition-colors">
                                  <Trash className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}

                  {/* Headlines Compact view */}
                  {viewMode === 'headlines' && (
                    <div key={`${currentFilter}-${searchQuery}-${priorityFilter}-${sortOrder}`} className="border border-border rounded-xl overflow-hidden divide-y divide-zinc-200 dark:divide-zinc-900 bg-white/10 dark:bg-zinc-950/15">
                      {filteredBookmarks.map((bm, index) => {
                        const domain = getDomain(bm.url)
                        const cat = categories.find(c => c.id === bm.category)
                        return (
                          <div 
                            key={bm.id} 
                            className="px-5 py-2.5 flex items-center justify-between gap-4 hover:bg-zinc-100/50 dark:hover:bg-zinc-900/10 group transition-all duration-200 animate-fade-in-slide"
                            style={{ animationDelay: `${index * 40}ms` }}
                          >
                            <div className="flex items-center gap-3 min-w-0 flex-grow">
                              <input 
                                type="checkbox"
                                checked={selectedBms.includes(bm.id)}
                                onChange={() => toggleSelectBookmark(bm.id)}
                                className="w-4 h-4 accent-indigo-600 rounded bg-white dark:bg-zinc-900 border-border shrink-0 cursor-pointer"
                              />
                              <img 
                                src={`https://www.google.com/s2/favicons?sz=64&domain=${domain}`} 
                                alt="" 
                                className="w-4 h-4 object-contain"
                                onError={(e) => { e.currentTarget.style.display = 'none' }}
                              />
                              <a href={bm.url} target="_blank" className="font-medium text-xs hover:text-indigo-600 dark:hover:text-indigo-400 hover:underline truncate text-zinc-800 dark:text-zinc-200">{bm.title}</a>
                              <span className="text-[10px] text-zinc-400 dark:text-zinc-600 font-mono truncate hidden md:inline">({domain})</span>
                              {bm.starred && <Star className="w-3 h-3 text-amber-500 dark:text-amber-400 fill-amber-500/10 dark:fill-amber-400/10" />}
                            </div>

                            <div className="flex items-center shrink-0 gap-3">
                              {cat && (
                                <span className="text-[8px] font-semibold" style={{ color: cat.color }}>
                                  {cat.name}
                                </span>
                              )}
                              <div className={cn(
                                "w-1.5 h-1.5 rounded-full",
                                bm.priority === 'high' && "bg-red-500",
                                bm.priority === 'medium' && "bg-amber-500",
                                bm.priority === 'low' && "bg-emerald-500"
                              )}></div>
                              
                              <div className="flex gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                                <button onClick={() => openBookmarkEdit(bm)} className="p-1 text-zinc-400 dark:text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-200 rounded transition-colors">
                                  <Edit2 className="w-3 h-3" />
                                </button>
                                <button onClick={() => moveToTrash(bm)} className="p-1 text-zinc-400 dark:text-zinc-500 hover:text-red-500 rounded transition-colors">
                                  <Trash className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}

                  {/* Moodboard creative View */}
                  {viewMode === 'moodboard' && (
                    <div key={`${currentFilter}-${searchQuery}-${priorityFilter}-${sortOrder}`} className="columns-1 md:columns-2 lg:columns-3 gap-6 space-y-6">
                      {filteredBookmarks.map((bm, index) => {
                        const domain = getDomain(bm.url)
                        const gradient = getDomainGradient(bm.url)
                        const initial = bm.title ? bm.title.charAt(0).toUpperCase() : '?'
                        const cat = categories.find(c => c.id === bm.category)

                        return (
                          <div 
                            key={bm.id} 
                            className="break-inside-avoid bg-white/70 dark:bg-zinc-950/40 border border-border rounded-xl p-5 card-hover-effect animate-fade-in-slide group flex flex-col"
                            style={{ animationDelay: `${index * 40}ms` }}
                          >
                            <div className="flex items-start justify-between gap-4 mb-3">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <input 
                                  type="checkbox"
                                  checked={selectedBms.includes(bm.id)}
                                  onChange={() => toggleSelectBookmark(bm.id)}
                                  className="w-4 h-4 accent-indigo-600 rounded bg-white dark:bg-zinc-900 border-border shrink-0 cursor-pointer"
                                />
                                <div className="w-8 h-8 rounded overflow-hidden shrink-0 border border-border bg-zinc-100 dark:bg-zinc-900 flex items-center justify-center font-bold text-sm relative">
                                  <img 
                                    src={`https://www.google.com/s2/favicons?sz=64&domain=${domain}`} 
                                    alt="" 
                                    className="absolute inset-0 w-full h-full object-contain p-1"
                                    onError={(e) => { e.currentTarget.style.display = 'none' }}
                                  />
                                  <div className={cn("w-full h-full flex items-center justify-center text-white text-xs bg-gradient-to-tr", gradient)}>
                                    {initial}
                                  </div>
                                </div>
                                <div className="min-w-0">
                                  <a href={bm.url} target="_blank" className="font-bold text-sm hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors line-clamp-1 text-zinc-900 dark:text-zinc-100">{bm.title}</a>
                                  <span className="text-[9px] text-zinc-500 font-mono block mt-0.5 truncate">{domain}</span>
                                </div>
                              </div>

                              <div className="flex shrink-0 gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                                <button onClick={() => openBookmarkEdit(bm)} className="text-zinc-400 dark:text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-200 p-0.5 rounded transition-colors">
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button onClick={() => moveToTrash(bm)} className="text-zinc-400 dark:text-zinc-500 hover:text-red-500 p-0.5 rounded transition-colors">
                                  <Trash className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            {/* Prominent Notes display for Moodboard layout */}
                            {bm.notes && (
                              <div className="bg-zinc-100/60 dark:bg-zinc-900/40 border border-zinc-200/50 dark:border-zinc-800/40 rounded-lg p-3 text-xs text-foreground/80 leading-relaxed font-sans mb-3 italic">
                                "{bm.notes}"
                              </div>
                            )}

                            <div className="flex items-center justify-between mt-auto pt-3 border-t border-border/80">
                              <div className="flex flex-wrap gap-1">
                                {cat && (
                                  <span className="text-[8px] font-semibold" style={{ color: cat.color }}>
                                    {cat.name}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5">
                                <div className={cn(
                                  "w-2 h-2 rounded-full",
                                  bm.priority === 'high' && "bg-red-500",
                                  bm.priority === 'medium' && "bg-amber-500",
                                  bm.priority === 'low' && "bg-emerald-500"
                                )}></div>
                                {bm.starred && <Star className="w-3 h-3 text-amber-500 dark:text-amber-400 fill-amber-500/20 dark:fill-amber-400/20" />}
                              </div>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </SidebarInset>

      {/* Modals & Dialog overlays */}

      {/* 1. Bookmark Creator Modal */}
      <Dialog open={isBookmarkModalOpen} onOpenChange={(open) => {
        setIsBookmarkModalOpen(open)
        if(!open) resetBookmarkForm()
      }}>
        <DialogContent className="sm:max-w-[500px] bg-white dark:bg-zinc-950 border border-border text-zinc-900 dark:text-zinc-100">
          <DialogHeader>
            <DialogTitle className="text-zinc-900 dark:text-zinc-50">{editBookmarkId ? 'Edit Bookmark' : 'Add New Bookmark'}</DialogTitle>
            <DialogDescription className="text-zinc-500 dark:text-zinc-400">Input URL link and details to categorize.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveBookmark} className="space-y-4 py-2">
            <div className="space-y-1.5">
              <label className="text-[10px] uppercase font-bold text-zinc-500 tracking-wider">URL Link</label>
              <input 
                type="url"
                required
                value={bmUrl}
                onChange={(e) => setBmUrl(e.target.value)}
                onBlur={handleUrlBlur}
                placeholder="https://example.com"
                className="w-full text-sm px-3 py-2 bg-white dark:bg-zinc-900 border border-border rounded-md focus:border-zinc-400 dark:focus:border-zinc-700 outline-none placeholder-zinc-400 dark:placeholder-zinc-600 text-zinc-900 dark:text-zinc-100 transition-colors"
              />
            </div>
            
            <div className="space-y-1.5">
              <label className="text-[10px] uppercase font-bold text-zinc-500 tracking-wider">Title</label>
              <input 
                type="text"
                required
                value={bmTitle}
                onChange={(e) => setBmTitle(e.target.value)}
                placeholder="Resource Title"
                className="w-full text-sm px-3 py-2 bg-white dark:bg-zinc-900 border border-border rounded-md focus:border-zinc-400 dark:focus:border-zinc-700 outline-none placeholder-zinc-400 dark:placeholder-zinc-600 text-zinc-900 dark:text-zinc-100 transition-colors"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[10px] uppercase font-bold text-zinc-500 tracking-wider">Collection</label>
                <select 
                  value={bmCategory}
                  onChange={(e) => setBmCategory(e.target.value)}
                  className="w-full text-sm px-3 py-2 bg-white dark:bg-zinc-900 border border-border rounded-md focus:border-zinc-400 dark:focus:border-zinc-700 outline-none text-zinc-800 dark:text-zinc-300 transition-colors"
                >
                  <option value="">No Collection</option>
                  {categories.map(cat => (
                    <option key={cat.id} value={cat.id}>{cat.name}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] uppercase font-bold text-zinc-500 tracking-wider">Priority</label>
                <select 
                  value={bmPriority}
                  onChange={(e) => setBmPriority(e.target.value as any)}
                  className="w-full text-sm px-3 py-2 bg-white dark:bg-zinc-900 border border-border rounded-md focus:border-zinc-400 dark:focus:border-zinc-700 outline-none text-zinc-800 dark:text-zinc-300 transition-colors"
                >
                  <option value="low">Low Priority</option>
                  <option value="medium">Medium Priority</option>
                  <option value="high">High Priority</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] uppercase font-bold text-zinc-500 tracking-wider">Tags (comma separated)</label>
              <input 
                type="text"
                value={bmTags}
                onChange={(e) => setBmTags(e.target.value)}
                placeholder="dev, css, design"
                className="w-full text-sm px-3 py-2 bg-white dark:bg-zinc-900 border border-border rounded-md focus:border-zinc-400 dark:focus:border-zinc-700 outline-none placeholder-zinc-400 dark:placeholder-zinc-600 text-zinc-900 dark:text-zinc-100 transition-colors"
              />
              {tagSuggestions.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  {tagSuggestions.map(tag => (
                    <span 
                      key={tag}
                      onClick={() => handleSelectTagSuggestion(tag)}
                      className="text-[10px] px-2 py-0.5 bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-900/60 text-indigo-700 dark:text-indigo-400 rounded-md cursor-pointer hover:bg-indigo-100 dark:hover:bg-indigo-950 transition-colors"
                    >
                      +{tag}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] uppercase font-bold text-zinc-500 tracking-wider">Notes / Summary</label>
              <textarea 
                value={bmNotes}
                onChange={(e) => setBmNotes(e.target.value)}
                placeholder="Add details, highlights, or links to remember..."
                className="w-full h-20 text-sm p-3 bg-white dark:bg-zinc-900 border border-border rounded-md focus:border-zinc-400 dark:focus:border-zinc-700 outline-none resize-none placeholder-zinc-400 dark:placeholder-zinc-600 text-zinc-900 dark:text-zinc-100 transition-colors"
              ></textarea>
            </div>

            <div className="flex gap-6 pt-2 select-none">
              <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer text-foreground/80">
                <input 
                  type="checkbox" 
                  checked={bmStarred}
                  onChange={(e) => setBmStarred(e.target.checked)}
                  className="w-4 h-4 accent-indigo-600 rounded bg-white dark:bg-zinc-900 border-border"
                />
                <span>Favorite (Star)</span>
              </label>

              <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer text-foreground/80">
                <input 
                  type="checkbox" 
                  checked={bmUnread}
                  onChange={(e) => setBmUnread(e.target.checked)}
                  className="w-4 h-4 accent-indigo-600 rounded bg-white dark:bg-zinc-900 border-border"
                />
                <span>Read Later</span>
              </label>
            </div>

            <DialogFooter className="pt-4">
              <DialogClose asChild>
                <Button type="button" variant="outline" className="border-border hover:bg-accent text-foreground/80">Cancel</Button>
              </DialogClose>
              <Button type="submit" className="bg-indigo-600 hover:bg-indigo-500 text-white">Save Bookmark</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* 2. Collection Creator Modal (supporting Nested Parent Collections) */}
      <Dialog open={isCategoryModalOpen} onOpenChange={(open) => {
        setIsCategoryModalOpen(open)
        if (!open) resetCategoryForm()
      }}>
        <DialogContent className="sm:max-w-[400px] bg-white dark:bg-zinc-950 border border-border text-zinc-900 dark:text-zinc-100">
          <DialogHeader>
            <DialogTitle className="text-zinc-900 dark:text-zinc-50">Create Collection</DialogTitle>
            <DialogDescription className="text-zinc-500 dark:text-zinc-400">Define a group with a color theme and optional parent category folder.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveCategory} className="space-y-4 py-2">
            <div className="space-y-1.5">
              <label className="text-[10px] uppercase font-bold text-zinc-500 tracking-wider">Name</label>
              <input 
                type="text"
                required
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="e.g. Documentation, Design Ideas"
                className="w-full text-sm px-3 py-2 bg-white dark:bg-zinc-900 border border-border rounded-md focus:border-zinc-400 dark:focus:border-zinc-700 outline-none placeholder-zinc-400 dark:placeholder-zinc-600 text-zinc-900 dark:text-zinc-100 transition-colors"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] uppercase font-bold text-zinc-500 tracking-wider">Parent Collection (Nested Folder)</label>
              <select 
                value={catParentId}
                onChange={(e) => setCatParentId(e.target.value)}
                className="w-full text-sm px-3 py-2 bg-white dark:bg-zinc-900 border border-border rounded-md focus:border-zinc-400 dark:focus:border-zinc-700 outline-none text-zinc-800 dark:text-zinc-300 transition-colors"
              >
                <option value="">No Parent (Root level)</option>
                {categories.map(cat => (
                  <option key={cat.id} value={cat.id}>{cat.name}</option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] uppercase font-bold text-zinc-500 tracking-wider">Theme Accent</label>
              <div className="flex flex-wrap gap-2.5">
                {ACCENTS.map(acc => (
                  <div 
                    key={acc.value}
                    onClick={() => setCatColor(acc.value)}
                    style={{ backgroundColor: acc.value }}
                    className={cn(
                      "w-7 h-7 rounded-full cursor-pointer transition-all border-2 border-transparent dark:border-zinc-900",
                      catColor === acc.value && "border-zinc-900 dark:border-white scale-110 shadow-md shadow-zinc-950"
                    )}
                    title={acc.name}
                  ></div>
                ))}
              </div>
            </div>

            <DialogFooter className="pt-4">
              <DialogClose asChild>
                <Button type="button" variant="outline" className="border-border hover:bg-accent text-foreground/80">Cancel</Button>
              </DialogClose>
              <Button type="submit" className="bg-indigo-600 hover:bg-indigo-500 text-white">Create Collection</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* 3. Tab Session Modal */}
      <Dialog open={isSessionModalOpen} onOpenChange={(open) => {
        setIsSessionModalOpen(open)
        if (!open) resetSessionForm()
      }}>
        <DialogContent className="sm:max-w-[480px] bg-white dark:bg-zinc-950 border border-border text-zinc-900 dark:text-zinc-100">
          <DialogHeader>
            <DialogTitle className="text-zinc-900 dark:text-zinc-50">{editSessionId ? 'Edit Tab Session' : 'Create Tab Session'}</DialogTitle>
            <DialogDescription className="text-zinc-500 dark:text-zinc-400">Add a name and paste list of URLs to group links together.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveSession} className="space-y-4 py-2">
            <div className="space-y-1.5">
              <label className="text-[10px] uppercase font-bold text-zinc-500 tracking-wider">Session Name</label>
              <input 
                type="text"
                required
                value={sessName}
                onChange={(e) => setSessName(e.target.value)}
                placeholder="e.g. Work Morning Setup"
                className="w-full text-sm px-3 py-2 bg-white dark:bg-zinc-900 border border-border rounded-md focus:border-zinc-400 dark:focus:border-zinc-700 outline-none placeholder-zinc-400 dark:placeholder-zinc-600 text-zinc-900 dark:text-zinc-100 transition-colors"
              />
            </div>
            
            <div className="space-y-1.5">
              <label className="text-[10px] uppercase font-bold text-zinc-500 tracking-wider">Description</label>
              <input 
                type="text"
                value={sessDesc}
                onChange={(e) => setSessDesc(e.target.value)}
                placeholder="What is this session workspace about?"
                className="w-full text-sm px-3 py-2 bg-white dark:bg-zinc-900 border border-border rounded-md focus:border-zinc-400 dark:focus:border-zinc-700 outline-none placeholder-zinc-400 dark:placeholder-zinc-600 text-zinc-900 dark:text-zinc-100 transition-colors"
              />
            </div>

            <div className="space-y-2">
              <label className="text-[10px] uppercase font-bold text-zinc-500 tracking-wider">Add URLs</label>
              <div className="flex gap-2">
                <input 
                  type="url"
                  value={sessUrlInput}
                  onChange={(e) => setSessUrlInput(e.target.value)}
                  placeholder="https://..."
                  className="flex-grow text-xs px-3 py-2 bg-white dark:bg-zinc-900 border border-border rounded-md focus:border-zinc-400 dark:focus:border-zinc-700 outline-none placeholder-zinc-400 dark:placeholder-zinc-650 text-zinc-900 dark:text-zinc-100 transition-colors"
                />
                <Button type="button" variant="secondary" size="sm" onClick={handleAddSessUrl} className="bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-100 hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors">Add URL</Button>
              </div>
              
              <div className="border border-border rounded-md bg-zinc-50 dark:bg-zinc-900/30 p-3 max-h-[140px] overflow-y-auto space-y-1.5">
                {sessUrls.length === 0 ? (
                  <div className="text-[10px] text-zinc-400 dark:text-zinc-600 text-center py-4">No links added to session yet.</div>
                ) : (
                  sessUrls.map((url, index) => (
                    <div key={index} className="flex justify-between items-center gap-3 p-1.5 bg-white dark:bg-zinc-950/40 rounded border border-border text-[11px] font-mono text-zinc-800 dark:text-zinc-300">
                      <span className="truncate text-zinc-600 dark:text-zinc-400">{url}</span>
                      <button 
                        type="button" 
                        onClick={() => setSessUrls(sessUrls.filter((_, i) => i !== index))}
                        className="text-red-500 hover:text-red-600 font-bold px-1 transition-colors"
                      >
                        &times;
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            <DialogFooter className="pt-4">
              <DialogClose asChild>
                <Button type="button" variant="outline" className="border-border hover:bg-accent text-foreground/80">Cancel</Button>
              </DialogClose>
              <Button type="submit" className="bg-indigo-600 hover:bg-indigo-500 text-white">Save Session</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* 4. Backup & Import Drawer */}
      <Dialog open={isImportExportOpen} onOpenChange={setIsImportExportOpen}>
        <DialogContent className="sm:max-w-[480px] bg-white dark:bg-zinc-950 border border-border text-zinc-900 dark:text-zinc-100">
          <DialogHeader>
            <DialogTitle className="text-zinc-900 dark:text-zinc-50">Backup & Import Manager</DialogTitle>
            <DialogDescription className="text-zinc-500 dark:text-zinc-400">Save your workspace data or import links from browser HTML bookmark files or raw text.</DialogDescription>
          </DialogHeader>
          <div className="space-y-6 py-2 max-h-[70vh] overflow-y-auto pr-2">
            {/* Export */}
            <div className="space-y-3">
              <h4 className="text-[10px] uppercase font-bold text-zinc-500 dark:text-zinc-400 tracking-wider">Export Data</h4>
              <p className="text-xs text-zinc-500">Save your bookmarks to file. Choose JSON for full backups, or Markdown for structured documents.</p>
              <div className="grid grid-cols-3 gap-2">
                <Button onClick={triggerJSONExport} className="w-full gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs h-9">
                  <Download className="w-3.5 h-3.5 text-white" />
                  <span>JSON</span>
                </Button>
                <Button onClick={triggerHTMLExport} className="w-full gap-1.5 bg-amber-600 hover:bg-amber-500 text-white text-xs h-9" title="Netscape Bookmark File — importable by Chrome, Firefox, Safari, Edge">
                  <Globe className="w-3.5 h-3.5 text-white" />
                  <span>Browser HTML</span>
                </Button>
                <Button onClick={triggerMarkdownExport} className="w-full gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs h-9">
                  <FileText className="w-3.5 h-3.5 text-white" />
                  <span>Markdown</span>
                </Button>
              </div>
              <p className="text-[10px] text-zinc-500">Browser HTML matches the format Chrome, Firefox, Safari and Edge import — folder structure preserved.</p>
            </div>

            <div className="border-t border-border"></div>

            {/* Import */}
            <div className="space-y-2">
              <h4 className="text-[10px] uppercase font-bold text-zinc-500 dark:text-zinc-400 tracking-wider">Upload JSON / HTML Bookmarks</h4>
              <label 
                htmlFor="import-input" 
                className="flex flex-col items-center justify-center border-2 border-dashed border-border rounded-lg p-5 cursor-pointer hover:border-indigo-500/40 hover:bg-accent/10 transition-all text-center"
              >
                <Import className="w-6 h-6 text-zinc-400 dark:text-zinc-500 mb-2" />
                <span className="text-xs font-semibold text-foreground/80">Choose File</span>
                <span className="text-[10px] text-zinc-400 dark:text-zinc-500 mt-1">Supports standard browser exports (.html) and backups (.json)</span>
                <input 
                  type="file" 
                  id="import-input" 
                  accept=".json,.html,.htm" 
                  className="hidden" 
                  onChange={handleFileUpload}
                />
              </label>
            </div>

            <div className="border-t border-border"></div>

            {/* Bulk Link Paste */}
            <div className="space-y-3">
              <h4 className="text-[10px] uppercase font-bold text-zinc-500 dark:text-zinc-400 tracking-wider">Bulk Link Parser</h4>
              <p className="text-[11px] text-zinc-500">Paste text containing multiple URLs. We'll extract and add them all to a collection.</p>
              <textarea 
                value={bulkInput}
                onChange={(e) => setBulkInput(e.target.value)}
                placeholder="Paste articles, standup notes, or links... (e.g. check out https://news.ycombinator.com and http://google.com)"
                className="w-full h-20 text-xs p-3 bg-white dark:bg-zinc-900 border border-border rounded-md focus:border-zinc-400 dark:focus:border-zinc-700 outline-none resize-none placeholder-zinc-400 dark:placeholder-zinc-600 text-zinc-800 dark:text-zinc-300 transition-colors"
              ></textarea>
              <div className="flex gap-2">
                <select 
                  value={bulkCategory}
                  onChange={(e) => setBulkCategory(e.target.value)}
                  className="text-xs flex-grow bg-white dark:bg-zinc-900 border border-border rounded px-2 text-zinc-800 dark:text-zinc-300 outline-none focus:border-zinc-400 dark:focus:border-zinc-700 transition-colors"
                >
                  <option value="">Save to (No Collection)</option>
                  {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <Button size="sm" onClick={handleBulkImport} className="bg-indigo-600 hover:bg-indigo-500 text-white">Extract and Import</Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* 4b. Duplicate Review Modal */}
      <Dialog
        open={isDuplicateReviewOpen}
        onOpenChange={(open) => {
          setIsDuplicateReviewOpen(open)
          if (!open) setPendingImport(null)
        }}
      >
        <DialogContent className="sm:max-w-[640px] bg-white dark:bg-zinc-950 border border-border text-zinc-900 dark:text-zinc-100">
          <DialogHeader>
            <DialogTitle className="text-zinc-900 dark:text-zinc-50">Review Duplicate Bookmarks</DialogTitle>
            <DialogDescription className="text-zinc-500 dark:text-zinc-400">
              {pendingImport
                ? `Found ${pendingImport.duplicates.length} link${pendingImport.duplicates.length === 1 ? '' : 's'} already in your library, alongside ${pendingImport.uniqueBookmarks.length} new one${pendingImport.uniqueBookmarks.length === 1 ? '' : 's'}. Choose what to do with each duplicate. Nothing is deleted.`
                : ''}
            </DialogDescription>
          </DialogHeader>

          {pendingImport && (
            <div className="space-y-3 py-2">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="text-xs h-8 border-border hover:bg-accent text-foreground/80"
                  onClick={() =>
                    setPendingImport(p =>
                      p ? { ...p, duplicates: p.duplicates.map(d => ({ ...d, action: 'keep-both' })) } : p
                    )
                  }
                >
                  Keep all as new
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="text-xs h-8 border-border hover:bg-accent text-foreground/80"
                  onClick={() =>
                    setPendingImport(p =>
                      p ? { ...p, duplicates: p.duplicates.map(d => ({ ...d, action: 'skip' })) } : p
                    )
                  }
                >
                  Skip all duplicates
                </Button>
              </div>

              <div className="max-h-[50vh] overflow-y-auto border border-border rounded-md divide-y divide-border">
                {pendingImport.duplicates.map((d, i) => (
                  <div key={i} className="p-3 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 truncate">
                          {d.incoming.title}
                        </div>
                        <div className="text-[11px] text-zinc-500 truncate">{d.incoming.url}</div>
                        <div className="text-[10px] text-zinc-400 mt-1">
                          Existing: <span className="text-zinc-500 dark:text-zinc-400">{d.existing.title}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          size="sm"
                          variant={d.action === 'skip' ? 'default' : 'outline'}
                          className={cn(
                            'text-[11px] h-7 px-2',
                            d.action === 'skip'
                              ? 'bg-zinc-800 hover:bg-zinc-700 text-white dark:bg-zinc-200 dark:hover:bg-zinc-100 dark:text-zinc-900'
                              : 'border-border hover:bg-accent text-foreground/80'
                          )}
                          onClick={() =>
                            setPendingImport(p => {
                              if (!p) return p
                              const next = [...p.duplicates]
                              next[i] = { ...next[i], action: 'skip' }
                              return { ...p, duplicates: next }
                            })
                          }
                        >
                          Skip
                        </Button>
                        <Button
                          size="sm"
                          variant={d.action === 'keep-both' ? 'default' : 'outline'}
                          className={cn(
                            'text-[11px] h-7 px-2',
                            d.action === 'keep-both'
                              ? 'bg-indigo-600 hover:bg-indigo-500 text-white'
                              : 'border-border hover:bg-accent text-foreground/80'
                          )}
                          onClick={() =>
                            setPendingImport(p => {
                              if (!p) return p
                              const next = [...p.duplicates]
                              next[i] = { ...next[i], action: 'keep-both' }
                              return { ...p, duplicates: next }
                            })
                          }
                        >
                          Keep both
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              className="border-border hover:bg-accent text-foreground/80"
              onClick={() => {
                setPendingImport(null)
                setIsDuplicateReviewOpen(false)
                triggerToast('Import cancelled.', 'info')
              }}
            >
              Cancel import
            </Button>
            <Button
              type="button"
              className="bg-indigo-600 hover:bg-indigo-500 text-white"
              onClick={() => {
                if (!pendingImport) return
                const kept = pendingImport.duplicates
                  .filter(d => d.action === 'keep-both')
                  .map(d => d.incoming)
                commitImport(pendingImport.newCategories, pendingImport.uniqueBookmarks, kept)
              }}
            >
              Confirm import
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 5. Health Diagnostic Scanner Modal */}
      <Dialog open={isDiagnosticsOpen} onOpenChange={setIsDiagnosticsOpen}>
        <DialogContent className="sm:max-w-[500px] bg-white dark:bg-zinc-950 border border-border text-zinc-900 dark:text-zinc-100">
          <DialogHeader>
            <DialogTitle className="text-zinc-900 dark:text-zinc-50">Data Health Diagnostics</DialogTitle>
            <DialogDescription className="text-zinc-500 dark:text-zinc-400">Scan and fix link duplication, protocol safety, and syntax issues.</DialogDescription>
          </DialogHeader>
          <div className="space-y-5 py-2 max-h-[70vh] overflow-y-auto pr-2">
            {/* Duplicates */}
            <div className="bg-zinc-50 dark:bg-zinc-900/30 border border-border rounded-lg p-4">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className={cn("w-4 h-4", healthReport.duplicates.length > 0 ? "text-amber-500" : "text-emerald-500")} />
                  <span className="text-xs font-bold text-zinc-800 dark:text-zinc-300">Duplicate Bookmark Check</span>
                </div>
                <span className="text-[10px] text-zinc-500 dark:text-zinc-400 font-bold bg-zinc-200 dark:bg-zinc-900 px-2 py-0.5 rounded-full font-mono">{healthReport.duplicates.length} found</span>
              </div>
              <p className="text-[11px] text-zinc-500 mb-3">Identifies exact same URLs saved multiple times.</p>
              {healthReport.duplicates.length > 0 && (
                <Button size="sm" variant="outline" className="w-full text-xs font-semibold h-8 border-border hover:bg-accent text-foreground/80" onClick={clearDuplicateBookmarks}>
                  De-duplicate (Keep Unique links only)
                </Button>
              )}
            </div>

            {/* Insecure Protocols */}
            <div className="bg-zinc-50 dark:bg-zinc-900/30 border border-border rounded-lg p-4">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <AlertTriangle className={cn("w-4 h-4", healthReport.insecure.length > 0 ? "text-amber-500" : "text-emerald-500")} />
                  <span className="text-xs font-bold text-zinc-800 dark:text-zinc-300">Insecure Protocol Scan (HTTP)</span>
                </div>
                <span className="text-[10px] text-zinc-500 dark:text-zinc-400 font-bold bg-zinc-200 dark:bg-zinc-900 px-2 py-0.5 rounded-full font-mono">{healthReport.insecure.length} found</span>
              </div>
              <p className="text-[11px] text-zinc-500 mb-3">Flags links pointing to insecure HTTP protocol instead of HTTPS.</p>
              {healthReport.insecure.length > 0 && (
                <Button size="sm" variant="outline" className="w-full text-xs font-semibold h-8 border-border hover:bg-accent text-foreground/80" onClick={upgradeInsecureLinks}>
                  Upgrade HTTP links to HTTPS
                </Button>
              )}
            </div>

            {/* Broken Links syntax check */}
            <div className="bg-zinc-50 dark:bg-zinc-900/30 border border-border rounded-lg p-4">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <Check className={cn("w-4 h-4", healthReport.brokenFormat.length > 0 ? "text-red-500" : "text-emerald-500")} />
                  <span className="text-xs font-bold text-zinc-800 dark:text-zinc-300">Malformed URL Links Check</span>
                </div>
                <span className="text-[10px] text-zinc-500 dark:text-zinc-400 font-bold bg-zinc-200 dark:bg-zinc-900 px-2 py-0.5 rounded-full font-mono">{healthReport.brokenFormat.length} found</span>
              </div>
              <p className="text-[11px] text-zinc-500">Flags link URLs missing valid hostnames or format protocols.</p>
              {healthReport.brokenFormat.length > 0 && (
                <div className="mt-3 text-[10px] text-zinc-555 dark:text-zinc-400 font-mono space-y-1 bg-white dark:bg-zinc-950 p-2 border border-zinc-150 dark:border-zinc-900 rounded max-h-24 overflow-y-auto">
                  {healthReport.brokenFormat.map(b => (
                    <div key={b.id} className="truncate text-red-500">Syntax error: {b.title} ({b.url})</div>
                  ))}
                </div>
              )}
            </div>

            {/* Domain Suffix Validity check */}
            <div className="bg-zinc-50 dark:bg-zinc-900/30 border border-border rounded-lg p-4">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <AlertTriangle className={cn("w-4 h-4", healthReport.invalidSuffix.length > 0 ? "text-amber-500" : "text-emerald-500")} />
                  <span className="text-xs font-bold text-zinc-800 dark:text-zinc-300">Domain Suffix Validity Check</span>
                </div>
                <span className="text-[10px] text-zinc-500 dark:text-zinc-400 font-bold bg-zinc-200 dark:bg-zinc-900 px-2 py-0.5 rounded-full font-mono">{healthReport.invalidSuffix.length} flagged</span>
              </div>
              <p className="text-[11px] text-zinc-500">Flags link URLs using invalid top-level domain suffixes (e.g. typos or missing suffixes).</p>
              {healthReport.invalidSuffix.length > 0 && (
                <div className="mt-3 text-[10px] text-zinc-555 dark:text-zinc-400 font-mono space-y-1 bg-white dark:bg-zinc-950 p-2 border border-zinc-150 dark:border-zinc-900 rounded max-h-24 overflow-y-auto">
                  {healthReport.invalidSuffix.map(b => (
                    <div key={b.id} className="truncate text-amber-600 dark:text-amber-400">Invalid Suffix: {b.title} ({b.url})</div>
                  ))}
                </div>
              )}
            </div>

            {/* Virtual Broken Link Scanner & Connectivity Check */}
            <div className="bg-zinc-50 dark:bg-zinc-900/30 border border-border rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <RefreshCw className={cn("w-4 h-4 text-indigo-500", isScanningConnectivity && "animate-spin")} />
                  <span className="text-xs font-bold text-zinc-800 dark:text-zinc-300">Virtual Connectivity Scanner</span>
                </div>
                <Badge variant="outline" className="font-mono text-[9px] bg-indigo-500/10 border-indigo-500/20 text-indigo-600 dark:text-indigo-400 uppercase font-bold">
                  {isScanningConnectivity ? 'Scanning...' : 'Ready'}
                </Badge>
              </div>
              <p className="text-[11px] text-zinc-500">
                Perform a virtual connectivity request on all active bookmarks to locate offline links, timeouts, and protocol issues.
              </p>
              <div className="flex gap-2">
                <Button 
                  size="sm"
                  onClick={runMockConnectivityCheck}
                  disabled={isScanningConnectivity || bookmarks.length === 0}
                  className="flex-grow gap-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs h-8"
                >
                  <Play className="w-3.5 h-3.5 text-white" />
                  <span>{isScanningConnectivity ? 'Scanning...' : 'Run Connectivity Check'}</span>
                </Button>
                {Object.keys(mockScanResults).length > 0 && (
                  <Button 
                    size="sm"
                    variant="outline"
                    onClick={deleteOfflineBookmarks}
                    disabled={isScanningConnectivity}
                    className="border-border hover:bg-red-500/10 hover:text-red-500 text-red-600 dark:text-red-400 text-xs h-8 font-semibold"
                  >
                    Prune Offline
                  </Button>
                )}
              </div>

              {Object.keys(mockScanResults).length > 0 && (
                <div className="space-y-2 pt-2 border-t border-border text-[10px]">
                  <div className="flex justify-between items-center text-zinc-500">
                    <span>Scan status ({Object.values(mockScanResults).filter(r => r.status !== 'idle').length} / {bookmarks.length})</span>
                    <span className="font-mono font-bold text-zinc-800 dark:text-zinc-300">
                      {Object.values(mockScanResults).filter(r => r.status === 'online').length} Online |{' '}
                      {Object.values(mockScanResults).filter(r => r.status === 'offline' || r.status === 'error').length} Failed
                    </span>
                  </div>

                  <div className="max-h-36 overflow-y-auto space-y-1.5 bg-white dark:bg-zinc-950 p-2 border border-zinc-150 dark:border-zinc-900 rounded font-mono">
                    {bookmarks.map(b => {
                      const res = mockScanResults[b.id]
                      if (!res) return null
                      return (
                        <div key={b.id} className="flex items-center justify-between py-0.5 border-b border-zinc-50 dark:border-zinc-900/50 last:border-b-0">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {res.status === 'checking' && <RefreshCw className="w-3 h-3 text-indigo-400 animate-spin shrink-0" />}
                            {res.status === 'online' && <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />}
                            {res.status === 'offline' && <AlertTriangle className="w-3 h-3 text-amber-500 shrink-0" />}
                            {res.status === 'error' && <X className="w-3.5 h-3.5 text-red-500 shrink-0" />}
                            <span className="truncate text-foreground/80 font-medium">{b.title}</span>
                          </div>
                          <div className="flex items-center shrink-0 font-mono text-[9px] gap-1.5">
                            {res.status === 'idle' && <span className="text-zinc-400">queued</span>}
                            {res.status === 'checking' && <span className="text-indigo-400 animate-pulse">pinging...</span>}
                            {res.status === 'online' && <span className="text-emerald-500 font-bold">{res.latency}ms</span>}
                            {res.status === 'offline' && <span className="text-amber-500 font-bold">Offline ({res.code})</span>}
                            {res.status === 'error' && <span className="text-red-555 font-bold">Failed ({res.code})</span>}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* 6. Theme Config Glass Customizer */}
      <Dialog open={isCustomizerOpen} onOpenChange={setIsCustomizerOpen}>
        <DialogContent className="sm:max-w-[400px] bg-white dark:bg-zinc-950 border border-border text-zinc-900 dark:text-zinc-100">
          <DialogHeader>
            <DialogTitle className="text-zinc-900 dark:text-zinc-50">Visual Workspace Theme Customizer</DialogTitle>
            <DialogDescription className="text-zinc-500 dark:text-zinc-400">Modify background blur, panel opacity, and global neon color presets.</DialogDescription>
          </DialogHeader>
          <div className="space-y-5 py-2 select-none max-h-[70vh] overflow-y-auto pr-2">
            {/* Blur slider */}
            <div className="space-y-2">
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-zinc-500 dark:text-zinc-400">Glassmorphism Blur Radius</span>
                <span className="font-mono text-indigo-600 dark:text-indigo-400 font-bold">{theme.blur}px</span>
              </div>
              <input 
                type="range" 
                min="0" 
                max="32" 
                value={theme.blur} 
                onChange={(e) => syncTheme({ ...theme, blur: parseInt(e.target.value) })}
                className="w-full h-1.5 bg-zinc-200 dark:bg-zinc-900 rounded-lg appearance-none cursor-pointer accent-indigo-500"
              />
            </div>

            {/* Opacity slider */}
            <div className="space-y-2">
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-zinc-500 dark:text-zinc-400">Glass opacity density</span>
                <span className="font-mono text-indigo-600 dark:text-indigo-400 font-bold">{Math.round(theme.opacity * 100)}%</span>
              </div>
              <input 
                type="range" 
                min="10" 
                max="90" 
                value={theme.opacity * 100} 
                onChange={(e) => syncTheme({ ...theme, opacity: parseFloat(e.target.value) / 100 })}
                className="w-full h-1.5 bg-zinc-200 dark:bg-zinc-900 rounded-lg appearance-none cursor-pointer accent-indigo-500"
              />
            </div>

            {/* Accent selection */}
            <div className="space-y-2.5">
              <label className="text-[10px] uppercase font-bold text-zinc-500 dark:text-zinc-400 tracking-wider">Global Workspace Color Accent</label>
              <div className="flex flex-wrap gap-2.5">
                {ACCENTS.map(acc => (
                  <div 
                    key={acc.value}
                    onClick={() => syncTheme({ ...theme, accent: acc.value })}
                    style={{ backgroundColor: acc.value }}
                    className={cn(
                      "w-7 h-7 rounded-full cursor-pointer border-2 border-transparent dark:border-zinc-900 transition-all",
                      theme.accent === acc.value && "border-zinc-900 dark:border-white scale-110"
                    )}
                    title={acc.name}
                  ></div>
                ))}
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Command Palette Modal */}
      <Dialog open={isCommandPaletteOpen} onOpenChange={setIsCommandPaletteOpen}>
        <DialogContent className="sm:max-w-[600px] bg-white dark:bg-zinc-950 border border-border text-zinc-900 dark:text-zinc-100 p-0 overflow-hidden backdrop-blur-xl hide-close">
          <DialogHeader className="sr-only">
            <DialogTitle>Command Palette</DialogTitle>
            <DialogDescription>Quickly search links, add bookmarks, or switch collections.</DialogDescription>
          </DialogHeader>
          <div className="flex items-center border-b border-border px-4 py-3 gap-3">
            <Search className="w-5 h-5 text-zinc-400 shrink-0" />
            <input 
              type="text"
              autoFocus
              value={cmdQuery}
              onChange={(e) => {
                setCmdQuery(e.target.value)
                setActiveCmdIndex(0)
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') {
                  e.preventDefault()
                  setActiveCmdIndex(prev => (filteredCommandItems.length > 0 ? (prev + 1) % filteredCommandItems.length : 0))
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault()
                  setActiveCmdIndex(prev => (filteredCommandItems.length > 0 ? (prev - 1 + filteredCommandItems.length) % filteredCommandItems.length : 0))
                } else if (e.key === 'Enter') {
                  e.preventDefault()
                  if (filteredCommandItems[activeCmdIndex]) {
                    filteredCommandItems[activeCmdIndex].handler()
                    setIsCommandPaletteOpen(false)
                    setCmdQuery('')
                  }
                }
              }}
              placeholder="Search links, switch collections, or add bookmark..."
              className="w-full text-sm bg-transparent outline-none text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-650 border-none focus:ring-0"
            />
            <div className="text-[10px] bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-700 px-1.5 py-0.5 rounded font-semibold font-mono">ESC</div>
          </div>
          
          <div className="max-h-[350px] overflow-y-auto p-2 space-y-1">
            {filteredCommandItems.length === 0 ? (
              <div className="text-zinc-500 text-xs text-center py-6">No matches found.</div>
            ) : (
              filteredCommandItems.map((item, idx) => {
                const isActive = idx === activeCmdIndex
                return (
                  <div 
                    key={item.id}
                    onClick={() => {
                      item.handler()
                      setIsCommandPaletteOpen(false)
                      setCmdQuery('')
                    }}
                    onMouseEnter={() => setActiveCmdIndex(idx)}
                    className={cn(
                      "flex items-center justify-between px-3 py-2.5 rounded-lg cursor-pointer transition-all duration-150 text-xs font-medium",
                      isActive 
                        ? "bg-indigo-600 text-white" 
                        : "text-foreground/80 hover:bg-accent hover:text-zinc-950 dark:hover:text-zinc-100"
                    )}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {item.type === 'action' && <Sliders className="w-4 h-4 shrink-0 opacity-70" />}
                      {item.type === 'collection' && <Folder className="w-4 h-4 shrink-0 opacity-70" />}
                      {item.type === 'bookmark' && <Globe className="w-4 h-4 shrink-0 opacity-70" />}
                      
                      <div className="min-w-0">
                        <div className="font-semibold truncate">{item.title}</div>
                        {item.subtitle && <div className={cn("text-[10px] truncate mt-0.5 opacity-70", isActive ? "text-indigo-200" : "text-zinc-400 dark:text-zinc-500")}>{item.subtitle}</div>}
                      </div>
                    </div>
                    <div className="shrink-0 flex items-center gap-1.5">
                      <span className="text-[10px] uppercase font-bold tracking-wider opacity-60">
                        {item.type}
                      </span>
                      {isActive && <Check className="w-3.5 h-3.5" />}
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Floating Bulk Actions bar */}
      {selectedBms.length > 0 && (
        <div
          role="toolbar"
          aria-label="Bulk actions"
          className="fixed bottom-3 md:bottom-6 left-1/2 -translate-x-1/2 z-[80] w-[calc(100%-1rem)] md:w-auto max-w-3xl bg-white/90 dark:bg-zinc-950/90 border border-border px-3 md:px-6 py-2.5 md:py-4 rounded-2xl md:rounded-full shadow-2xl flex flex-wrap items-center justify-center gap-2 md:gap-6 backdrop-blur-xl animate-in fade-in slide-in-from-bottom-6 duration-300 select-none text-zinc-900 dark:text-zinc-100"
        >
          <div className="flex items-center gap-2 text-sm font-semibold">
            <CheckCircle2 className="w-4 h-4 text-indigo-500" />
            <span className="text-zinc-800 dark:text-zinc-200"><span className="text-indigo-600 dark:text-indigo-400 font-bold">{selectedBms.length}</span> selected</span>
          </div>
          
          <div className="hidden md:block h-6 w-px bg-zinc-200 dark:bg-zinc-800" />
          
          <div className="flex items-center gap-2">
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={() => {
                const visibleIds = filteredBookmarks.map(b => b.id)
                setSelectedBms(prev => [...new Set([...prev, ...visibleIds])])
              }}
              className="min-h-11 md:min-h-0 md:h-8 text-xs text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 focus-visible:ring-2 focus-visible:ring-indigo-500"
              aria-label="Select all visible bookmarks"
            >
              Select All
            </Button>
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={() => setSelectedBms([])}
              className="min-h-11 md:min-h-0 md:h-8 text-xs text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 focus-visible:ring-2 focus-visible:ring-indigo-500"
              aria-label="Clear selection"
            >
              Clear
            </Button>
          </div>

          <div className="hidden md:block h-6 w-px bg-zinc-200 dark:bg-zinc-800" />

          <div className="flex flex-wrap items-center justify-center gap-2 md:gap-3">
            <Button 
              size="sm"
              onClick={handleBulkStar}
              aria-label={`Star ${selectedBms.length} selected bookmarks`}
              className="min-h-11 md:min-h-0 md:h-8 gap-1.5 bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/20 rounded-full font-medium text-xs px-3.5 transition-colors focus-visible:ring-2 focus-visible:ring-amber-500"
            >
              <Star className="w-3.5 h-3.5 fill-amber-500/10" />
              <span className="hidden xs:inline sm:inline">Star</span>
            </Button>
            
            <div className="relative">
              <label htmlFor="bulk-move-select" className="sr-only">Move selected bookmarks to collection</label>
              <select 
                id="bulk-move-select"
                aria-label="Move selected bookmarks to collection"
                onChange={(e) => {
                  if (e.target.value) {
                    handleBulkMove(e.target.value)
                    e.target.value = ''
                  }
                }}
                className="min-h-11 md:min-h-0 md:h-8 text-xs bg-zinc-100 dark:bg-zinc-900 hover:bg-zinc-200 dark:hover:bg-zinc-800 border border-border rounded-full px-3.5 text-zinc-800 dark:text-zinc-300 outline-none cursor-pointer transition-colors font-medium appearance-none pr-8 focus-visible:ring-2 focus-visible:ring-indigo-500"
                style={{ backgroundImage: `url("data:image/svg+xml;charset=UTF-8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E")`, backgroundRepeat: 'no-repeat', backgroundPosition: 'right 10px center', backgroundSize: '12px' }}
                defaultValue=""
              >
                <option value="" disabled hidden>Move…</option>
                {categories.map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>

            <Button 
              size="sm"
              variant="destructive"
              onClick={handleBulkDelete}
              aria-label={`Delete ${selectedBms.length} selected bookmarks`}
              className="min-h-11 md:min-h-0 md:h-8 gap-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-600 dark:text-red-400 border border-red-500/20 rounded-full font-medium text-xs px-3.5 transition-colors focus-visible:ring-2 focus-visible:ring-red-500"
            >
              <Trash className="w-3.5 h-3.5" />
              <span className="hidden xs:inline sm:inline">Delete</span>
            </Button>

            <Button
              size="sm"
              onClick={() => handleBulkTags('add')}
              className="min-h-11 md:min-h-0 md:h-8 gap-1.5 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 rounded-full font-medium text-xs px-3.5 transition-colors focus-visible:ring-2 focus-visible:ring-indigo-500"
              title="Add tags to selected bookmarks"
              aria-label="Add tags to selected bookmarks"
            >
              <Tag className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Add Tags</span>
            </Button>

            <Button
              size="sm"
              onClick={() => handleBulkTags('replace')}
              className="min-h-11 md:min-h-0 md:h-8 gap-1.5 bg-zinc-500/10 hover:bg-zinc-500/20 text-foreground/80 border border-zinc-500/20 rounded-full font-medium text-xs px-3.5 transition-colors focus-visible:ring-2 focus-visible:ring-zinc-500"
              title="Replace tags on selected bookmarks"
              aria-label="Replace tags on selected bookmarks"
            >
              <Tag className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Set Tags</span>
            </Button>
          </div>
        </div>
      )}

      {/* Floating Toast Notification Container */}
      <div className="fixed bottom-6 right-6 z-[100] flex flex-col gap-2.5 select-none pointer-events-none">
        {toasts.map(t => (
          <div 
            key={t.id}
            className={cn(
              "px-4 py-2.5 rounded-lg border shadow-xl flex items-center justify-between gap-3 text-xs font-semibold pointer-events-auto max-w-sm animate-in fade-in slide-in-from-bottom-5",
              t.type === 'success' && "bg-emerald-50 dark:bg-emerald-950 border-emerald-250 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300",
              t.type === 'error' && "bg-red-50 dark:bg-red-950 border-red-250 dark:border-red-800 text-red-800 dark:text-red-300",
              t.type === 'info' && "bg-white dark:bg-zinc-950 border-border text-zinc-800 dark:text-zinc-300"
            )}
          >
            <span>{t.text}</span>
            <button 
              onClick={() => setToasts(prev => prev.filter(x => x.id !== t.id))}
              className="text-zinc-400 dark:text-zinc-500 hover:text-zinc-600 dark:hover:text-zinc-300 font-bold text-sm leading-none"
            >
              &times;
            </button>
          </div>
        ))}
      </div>
    </SidebarProvider>
  )
}

export const Route = createFileRoute('/')({
  component: App,
})
