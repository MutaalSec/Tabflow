import { Fragment, useEffect, useState } from "react"
import { toast } from "sonner"
import {
  Globe, Star, Clock, Layers, Trash, Plus, X, Wifi, WifiOff,
  ChevronRight, GripVertical, ChevronsDownUp, ChevronsUpDown, Zap,
} from "lucide-react"
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragOverlay,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core"
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
  arrayMove,
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar"
import { cn } from "@/lib/utils"

type CategoryNode = {
  id: string
  name: string
  color?: string
  parentId?: string | null
  children?: CategoryNode[]
}

type Bookmark = {
  id: string
  category?: string
  starred?: boolean
  unread?: boolean
}

interface AppSidebarProps {
  bookmarks: Bookmark[]
  sessionsCount: number
  trashCount: number
  openTabsCount?: number
  currentFilter: string
  setCurrentFilter: (v: string) => void
  categoriesTree: CategoryNode[]
  categoriesCount: number
  onCreateCategory: () => void
  onDeleteCategory: (id: string) => void
  onReorderCategories: (orderedRootIds: string[]) => void
  onReorderChildren: (parentId: string, orderedChildIds: string[]) => void
  tagsList: Array<[string, number]>
  isOffline: boolean
}

const LIBRARY_ITEMS = [
  { key: "all", label: "All Bookmarks", icon: Globe, tint: "" },
  { key: "starred", label: "Favorites", icon: Star, tint: "text-amber-400" },
  { key: "unread", label: "Read Later", icon: Clock, tint: "text-cyan-400" },
  { key: "sessions", label: "Tab Sessions", icon: Layers, tint: "text-indigo-400" },
  { key: "trash", label: "Trash", icon: Trash, tint: "text-red-400" },
] as const

export function AppSidebar({
  bookmarks,
  sessionsCount,
  trashCount,
  openTabsCount,
  currentFilter,
  setCurrentFilter,
  categoriesTree,
  categoriesCount,
  onCreateCategory,
  onDeleteCategory,
  onReorderCategories,
  onReorderChildren,
  tagsList,
  isOffline,
}: AppSidebarProps) {
  const counts: Record<string, number> = {
    all: bookmarks.length,
    starred: bookmarks.filter((b) => b.starred).length,
    unread: bookmarks.filter((b) => b.unread).length,
    sessions: sessionsCount,
    trash: trashCount,
    'live-tabs': openTabsCount ?? 0,
  }

  // Expand/collapse state per parent id, persisted to localStorage
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  useEffect(() => {
    try {
      const raw = localStorage.getItem("tf_expanded_cats")
      if (raw) setExpanded(new Set(JSON.parse(raw) as string[]))
    } catch {}
  }, [])
  const toggleExpanded = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      try {
        localStorage.setItem("tf_expanded_cats", JSON.stringify([...next]))
      } catch {}
      return next
    })
  }

  // Ids of collections that actually have sub-folders — the only ones with an
  // expand/collapse state that matters.
  const expandableIds = categoriesTree
    .filter((c) => (c.children?.length ?? 0) > 0)
    .map((c) => c.id)
  const allExpanded =
    expandableIds.length > 0 && expandableIds.every((id) => expanded.has(id))
  const anyExpanded = expandableIds.some((id) => expanded.has(id))
  const setAllExpanded = (open: boolean) => {
    const next = open ? new Set(expandableIds) : new Set<string>()
    setExpanded(next)
    try {
      localStorage.setItem("tf_expanded_cats", JSON.stringify([...next]))
    } catch {}
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const [activeDragId, setActiveDragId] = useState<string | null>(null)
  const [overId, setOverId] = useState<string | null>(null)
  const [shakeId, setShakeId] = useState<string | null>(null)
  const [liveMessage, setLiveMessage] = useState<string>("")
  const activeDragCat = activeDragId
    ? categoriesTree.find((c) => c.id === activeDragId) ?? null
    : null

  // Walk the tree to check ancestry — used to block dropping a node into its
  // own subtree (would create a cycle).
  const isDescendant = (
    nodes: CategoryNode[],
    ancestorId: string,
    candidateId: string,
  ): boolean => {
    const find = (list: CategoryNode[]): CategoryNode | null => {
      for (const n of list) {
        if (n.id === ancestorId) return n
        if (n.children) {
          const hit = find(n.children)
          if (hit) return hit
        }
      }
      return null
    }
    const ancestor = find(nodes)
    if (!ancestor?.children) return false
    const walk = (list: CategoryNode[]): boolean =>
      list.some((c) => c.id === candidateId || (c.children && walk(c.children)))
    return walk(ancestor.children)
  }

  const flashShake = (id: string) => {
    setShakeId(id)
    window.setTimeout(() => {
      setShakeId((cur) => (cur === id ? null : cur))
    }, 450)
  }

  const rejectDrop = (id: string, message: string) => {
    toast.error(message)
    flashShake(id)
    // Announce to screen readers via a dedicated assertive region — separate
    // from sonner's toast region so the message is read even when the toast
    // is dismissed or the SR ignores the toast landmark.
    setLiveMessage("")
    // Force re-announcement even if the message text is identical.
    window.setTimeout(() => setLiveMessage(message), 30)
    window.setTimeout(() => setLiveMessage(""), 3000)
    // Move focus back to the affected row's drag handle so keyboard/SR users
    // land on a meaningful control after the invalid drop.
    window.setTimeout(() => {
      const el = document.querySelector<HTMLElement>(
        `[data-drag-handle-id="${window.CSS.escape(id)}"]`,
      )
      el?.focus()
    }, 0)
  }

  const handleDragStart = (event: DragStartEvent) => {
    setActiveDragId(String(event.active.id))
  }
  const handleDragOver = (event: { over: { id: string | number } | null }) => {
    setOverId(event.over ? String(event.over.id) : null)
  }
  const handleDragCancel = () => {
    setActiveDragId(null)
    setOverId(null)
  }

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveDragId(null)
    setOverId(null)
    const { active, over } = event
    if (!over) return
    const activeId = String(active.id)
    const overIdStr = String(over.id)
    if (activeId === overIdStr) {
      // Silent no-op — user dropped on the same row.
      return
    }
    // Defensive: block cycles even though root-level sortable is siblings-only.
    if (isDescendant(categoriesTree, activeId, overIdStr)) {
      rejectDrop(activeId, "Can't drop a collection into its own sub-folder")
      return
    }
    const ids = categoriesTree.map((c) => c.id)
    const oldIndex = ids.indexOf(activeId)
    const newIndex = ids.indexOf(overIdStr)
    if (oldIndex < 0 || newIndex < 0) {
      rejectDrop(activeId, "Can't move a collection into another collection")
      return
    }
    onReorderCategories(arrayMove(ids, oldIndex, newIndex))
  }

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border">
        <div className="flex items-center gap-2 px-1 py-1.5">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-gradient-to-tr from-indigo-500 to-cyan-400">
            <Layers className="h-4 w-4 text-white" />
          </div>
          <div className="flex min-w-0 flex-1 items-center gap-2 group-data-[collapsible=icon]:hidden">
            <span className="truncate text-sm font-semibold tracking-tight">TabFlow</span>
            <span className="rounded border border-sidebar-border px-1 py-px font-mono text-[9px] uppercase tracking-wider text-muted-foreground">
              Pro
            </span>
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent>
        {/* Screen-reader announcements for invalid drag-and-drop drops. */}
        <div
          role="status"
          aria-live="assertive"
          aria-atomic="true"
          className="sr-only"
        >
          {liveMessage}
        </div>
        <SidebarGroup>
          <SidebarGroupLabel>Library</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {LIBRARY_ITEMS.map(({ key, label, icon: Icon, tint }) => {
                const active = currentFilter === key
                return (
                  <SidebarMenuItem key={key}>
                    <SidebarMenuButton
                      isActive={active}
                      onClick={() => setCurrentFilter(key)}
                      tooltip={label}
                    >
                      <Icon className={cn("h-4 w-4", !active && tint)} />
                      <span>{label}</span>
                    </SidebarMenuButton>
                    <SidebarMenuBadge className="tabular-nums">{counts[key]}</SidebarMenuBadge>
                  </SidebarMenuItem>
                )
              })}

            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>Collections</SidebarGroupLabel>
          {expandableIds.length > 0 && (
            <>
              <SidebarGroupAction
                className="right-14"
                onClick={() => setAllExpanded(true)}
                disabled={allExpanded}
                title="Expand all"
                aria-label="Expand all collections"
              >
                <ChevronsUpDown className="h-3.5 w-3.5" />
              </SidebarGroupAction>
              <SidebarGroupAction
                className="right-8"
                onClick={() => setAllExpanded(false)}
                disabled={!anyExpanded}
                title="Collapse all"
                aria-label="Collapse all collections"
              >
                <ChevronsDownUp className="h-3.5 w-3.5" />
              </SidebarGroupAction>
            </>
          )}
          <SidebarGroupAction
            onClick={onCreateCategory}
            title="Create collection"
            aria-label="Create collection"
          >
            <Plus className="h-3.5 w-3.5" />
          </SidebarGroupAction>
          <SidebarGroupContent>
            {categoriesCount === 0 ? (
              <div className="px-3 py-1 text-[11px] text-muted-foreground group-data-[collapsible=icon]:hidden">
                No collections yet.
              </div>
            ) : (
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragStart={handleDragStart}
                onDragOver={handleDragOver}
                onDragCancel={handleDragCancel}
                onDragEnd={handleDragEnd}
              >
                <SortableContext
                  items={categoriesTree.map((c) => c.id)}
                  strategy={verticalListSortingStrategy}
                >
                  <SidebarMenu>
                    {categoriesTree.map((cat) => (
                      <SortableCategory
                        key={cat.id}
                        cat={cat}
                        bookmarks={bookmarks}
                        currentFilter={currentFilter}
                        setCurrentFilter={setCurrentFilter}
                        onDeleteCategory={onDeleteCategory}
                        isExpanded={expanded.has(cat.id)}
                        onToggleExpanded={() => toggleExpanded(cat.id)}
                        onReorderChildren={onReorderChildren}
                        shouldShake={shakeId === cat.id}
                        shakeChildId={shakeId}
                        onRejectChildDrop={rejectDrop}
                        isDropTarget={
                          !!activeDragId &&
                          overId === cat.id &&
                          overId !== activeDragId
                        }
                        dropPosition={
                          activeDragId && overId === cat.id
                            ? categoriesTree.findIndex((c) => c.id === activeDragId) <
                              categoriesTree.findIndex((c) => c.id === cat.id)
                              ? "after"
                              : "before"
                            : null
                        }
                      />
                    ))}
                  </SidebarMenu>
                </SortableContext>
                <DragOverlay dropAnimation={{ duration: 180 }}>
                  {activeDragCat ? (
                    <div className="flex items-center gap-2 rounded-md border border-sidebar-border bg-sidebar-accent px-2 py-1.5 text-sm text-sidebar-accent-foreground shadow-lg ring-1 ring-sidebar-ring/40">
                      <GripVertical className="h-3.5 w-3.5 text-muted-foreground" />
                      <span
                        className="inline-block h-2 w-2 shrink-0 rounded-full"
                        style={{
                          backgroundColor:
                            activeDragCat.color ?? "var(--muted-foreground)",
                        }}
                        aria-hidden
                      />
                      <span className="truncate">{activeDragCat.name}</span>
                    </div>
                  ) : null}
                </DragOverlay>
              </DndContext>
            )}
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup className="group-data-[collapsible=icon]:hidden">
          <SidebarGroupLabel>Tags</SidebarGroupLabel>
          <SidebarGroupContent>
            <div className="flex flex-wrap gap-1 px-2">
              {tagsList.length === 0 ? (
                <div className="text-[11px] text-muted-foreground">No tags yet.</div>
              ) : (
                tagsList.map(([tag, count]) => {
                  const filterVal = `tag:${tag}`
                  const isActive = currentFilter === filterVal
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setCurrentFilter(isActive ? "all" : filterVal)}
                      aria-pressed={isActive}
                      className={cn(
                        "inline-flex h-6 items-center gap-1 rounded-md px-1.5 text-[11px] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring",
                        isActive
                          ? "bg-sidebar-accent text-sidebar-accent-foreground"
                          : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground"
                      )}
                    >
                      <span>#{tag}</span>
                      <span className="opacity-60 tabular-nums">{count}</span>
                    </button>
                  )
                })
              )}
            </div>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border">
        <div className="flex items-center justify-between px-2 py-1 text-[11px] text-muted-foreground group-data-[collapsible=icon]:hidden">
          <span className="tabular-nums">{bookmarks.length} links</span>
          <span className="inline-flex items-center gap-1">
            {isOffline ? (
              <>
                <WifiOff className="h-3 w-3 text-amber-400" />
                <span>Offline</span>
              </>
            ) : (
              <>
                <Wifi className="h-3 w-3 text-emerald-400" />
                <span>Online</span>
              </>
            )}
          </span>
        </div>
      </SidebarFooter>
    </Sidebar>
  )
}

interface SortableCategoryProps {
  cat: CategoryNode
  bookmarks: Bookmark[]
  currentFilter: string
  setCurrentFilter: (v: string) => void
  onDeleteCategory: (id: string) => void
  isExpanded: boolean
  onToggleExpanded: () => void
  onReorderChildren: (parentId: string, orderedChildIds: string[]) => void
  isDropTarget: boolean
  dropPosition: "before" | "after" | null
  shouldShake: boolean
  shakeChildId: string | null
  onRejectChildDrop: (id: string, message: string) => void
}

function SortableCategory({
  cat,
  bookmarks,
  currentFilter,
  setCurrentFilter,
  onDeleteCategory,
  isExpanded,
  onToggleExpanded,
  onReorderChildren,
  isDropTarget,
  dropPosition,
  shouldShake,
  shakeChildId,
  onRejectChildDrop,
}: SortableCategoryProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: cat.id })

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.35 : 1,
  }

  const count = bookmarks.filter((b) => b.category === cat.id).length
  const isActive = currentFilter === cat.id
  const hasChildren = !!cat.children && cat.children.length > 0

  // Nested DnD state for sub-folders
  const childSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const [activeChildId, setActiveChildId] = useState<string | null>(null)
  const [overChildId, setOverChildId] = useState<string | null>(null)
  const activeChild = activeChildId
    ? cat.children?.find((c) => c.id === activeChildId) ?? null
    : null

  const handleChildDragEnd = (event: DragEndEvent) => {
    setActiveChildId(null)
    setOverChildId(null)
    const { active, over } = event
    if (!over) return
    const activeId = String(active.id)
    const overStr = String(over.id)
    if (activeId === overStr) return
    const ids = (cat.children ?? []).map((c) => c.id)
    const oldIndex = ids.indexOf(activeId)
    const newIndex = ids.indexOf(overStr)
    if (oldIndex < 0 || newIndex < 0) {
      onRejectChildDrop(
        activeId,
        "Sub-folders can only be reordered within the same collection",
      )
      return
    }
    onReorderChildren(cat.id, arrayMove(ids, oldIndex, newIndex))
  }

  return (
    <Fragment>
      <SidebarMenuItem
        ref={setNodeRef}
        style={style}
        className={cn(
          "group/cat relative",
          isDragging &&
            "rounded-md outline-2 outline-dashed outline-sidebar-ring/50",
          shouldShake && "animate-shake",
        )}
      >
        {/* Drop indicator line — shows above or below the hovered row */}
        {isDropTarget && dropPosition === "before" && (
          <span
            aria-hidden
            className="pointer-events-none absolute inset-x-1 -top-px z-20 h-0.5 rounded-full bg-sidebar-ring shadow-[0_0_0_2px_var(--sidebar-background)]"
          />
        )}
        {isDropTarget && dropPosition === "after" && (
          <span
            aria-hidden
            className="pointer-events-none absolute inset-x-1 -bottom-px z-20 h-0.5 rounded-full bg-sidebar-ring shadow-[0_0_0_2px_var(--sidebar-background)]"
          />
        )}
        {/* Drag handle sits just outside the row (revealed on hover). */}
        <button
          type="button"
          aria-label={`Reorder ${cat.name}`}
          data-drag-handle-id={cat.id}
          className="absolute left-[-2px] top-1/2 z-20 flex h-5 w-4 -translate-y-1/2 cursor-grab items-center justify-center rounded text-muted-foreground opacity-0 transition-opacity hover:text-sidebar-foreground focus:outline-none focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-sidebar-ring active:cursor-grabbing group-hover/cat:opacity-100 group-data-[collapsible=icon]:hidden"
          {...attributes}
          {...listeners}
        >
          <GripVertical className="h-3.5 w-3.5" />
        </button>

        {/* Leading slot: chevron when hasChildren, otherwise the colored dot.
            Sits over the menu-button's left padding so text aligns with Library rows. */}
        <div className="pointer-events-none absolute left-2 top-1/2 z-10 flex h-4 w-4 -translate-y-1/2 items-center justify-center group-data-[collapsible=icon]:hidden">
          {hasChildren ? (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation()
                e.preventDefault()
                onToggleExpanded()
              }}
              aria-label={isExpanded ? `Collapse ${cat.name}` : `Expand ${cat.name}`}
              aria-expanded={isExpanded}
              className="pointer-events-auto flex h-4 w-4 items-center justify-center rounded text-muted-foreground hover:text-sidebar-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
            >
              <ChevronRight
                className={cn(
                  "h-3.5 w-3.5 transition-transform duration-150",
                  isExpanded && "rotate-90",
                )}
              />
            </button>
          ) : (
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: cat.color ?? "var(--muted-foreground)" }}
              aria-hidden
            />
          )}
        </div>

        <SidebarMenuButton
          isActive={isActive}
          onClick={() => setCurrentFilter(cat.id)}
          tooltip={cat.name}
          className="pl-8"
        >
          <span className="truncate">{cat.name}</span>
        </SidebarMenuButton>
        <SidebarMenuBadge
          className={cn(
            "tabular-nums transition-opacity",
            "group-hover/cat:opacity-0 peer-hover/menu-button:opacity-0",
          )}
        >
          {count}
        </SidebarMenuBadge>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onDeleteCategory(cat.id)
          }}
          aria-label={`Delete collection ${cat.name}`}
          title={`Delete collection ${cat.name}`}
          className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground opacity-0 transition-opacity hover:bg-sidebar-accent hover:text-red-400 group-hover/cat:opacity-100 focus:outline-none focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-sidebar-ring"
        >
          <X className="h-3 w-3" />
        </button>
      </SidebarMenuItem>
      {hasChildren && isExpanded && (
        <DndContext
          sensors={childSensors}
          collisionDetection={closestCenter}
          onDragStart={(e) => setActiveChildId(String(e.active.id))}
          onDragOver={(e) => setOverChildId(e.over ? String(e.over.id) : null)}
          onDragCancel={() => {
            setActiveChildId(null)
            setOverChildId(null)
          }}
          onDragEnd={handleChildDragEnd}
        >
          <SortableContext
            items={cat.children!.map((c) => c.id)}
            strategy={verticalListSortingStrategy}
          >
            <SidebarMenuSub>
              {cat.children!.map((child) => {
                const childIds = cat.children!.map((c) => c.id)
                const activeIdx = activeChildId ? childIds.indexOf(activeChildId) : -1
                const overIdx = overChildId === child.id ? childIds.indexOf(child.id) : -1
                const dropPos: "before" | "after" | null =
                  activeChildId && overChildId === child.id && activeChildId !== child.id
                    ? activeIdx < overIdx
                      ? "after"
                      : "before"
                    : null
                return (
                  <SortableChild
                    key={child.id}
                    child={child}
                    isActive={currentFilter === child.id}
                    onSelect={() => setCurrentFilter(child.id)}
                    dropPosition={dropPos}
                    shouldShake={shakeChildId === child.id}
                  />
                )
              })}
            </SidebarMenuSub>
          </SortableContext>
          <DragOverlay dropAnimation={{ duration: 160 }}>
            {activeChild ? (
              <div className="flex items-center gap-2 rounded-md border border-sidebar-border bg-sidebar-accent px-2 py-1 text-xs text-sidebar-accent-foreground shadow-lg ring-1 ring-sidebar-ring/40">
                <GripVertical className="h-3 w-3 text-muted-foreground" />
                <span
                  className="inline-block h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: activeChild.color ?? "var(--muted-foreground)" }}
                  aria-hidden
                />
                <span className="truncate">{activeChild.name}</span>
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      )}
    </Fragment>
  )
}

interface SortableChildProps {
  child: CategoryNode
  isActive: boolean
  onSelect: () => void
  dropPosition: "before" | "after" | null
  shouldShake: boolean
}

function SortableChild({ child, isActive, onSelect, dropPosition, shouldShake }: SortableChildProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: child.id })

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.35 : 1,
  }

  return (
    <SidebarMenuSubItem
      ref={setNodeRef}
      style={style}
      className={cn(
        "group/child relative",
        isDragging && "rounded-md outline-2 outline-dashed outline-sidebar-ring/50",
        shouldShake && "animate-shake",
      )}
    >
      {dropPosition === "before" && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-1 -top-px z-20 h-0.5 rounded-full bg-sidebar-ring shadow-[0_0_0_2px_var(--sidebar-background)]"
        />
      )}
      {dropPosition === "after" && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-1 -bottom-px z-20 h-0.5 rounded-full bg-sidebar-ring shadow-[0_0_0_2px_var(--sidebar-background)]"
        />
      )}
      <button
        type="button"
        aria-label={`Reorder ${child.name}`}
        data-drag-handle-id={child.id}
        className="absolute left-0 top-1/2 z-10 flex h-4 w-4 -translate-y-1/2 cursor-grab items-center justify-center rounded text-muted-foreground opacity-0 transition-opacity hover:text-sidebar-foreground focus:outline-none focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-sidebar-ring active:cursor-grabbing group-hover/child:opacity-100"
        {...attributes}
        {...listeners}
      >
        <GripVertical className="h-3 w-3" />
      </button>
      <SidebarMenuSubButton isActive={isActive} onClick={onSelect}>
        <span
          className="inline-block h-1.5 w-1.5 shrink-0 rounded-full"
          style={{ backgroundColor: child.color ?? "var(--muted-foreground)" }}
          aria-hidden
        />
        <span className="truncate">{child.name}</span>
      </SidebarMenuSubButton>
    </SidebarMenuSubItem>
  )
}