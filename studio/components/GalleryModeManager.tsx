import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react'
import {createPortal} from 'react-dom'
import {
  ArrayOfObjectsItem,
  EditPortal,
  insert,
  set,
  setIfMissing,
  unset,
  useClient,
  type ArrayOfObjectsInputProps,
  type BooleanInputProps,
  type ObjectInputProps,
  type ObjectItemProps,
  type Path,
  type StringInputProps,
} from 'sanity'
import {MultiImageUploadControls} from './MultiImageUploadInput'

export type GalleryModeValue = 'normal' | 'hero' | 'sections'

interface GalleryPhotoRecord {
  _key: string
  _type?: string
  includeInSlideshow?: boolean
  altText?: string
  asset?: {_type: 'reference'; _ref: string}
  hotspot?: Record<string, unknown>
  crop?: Record<string, unknown>
  [key: string]: unknown
}

interface GallerySectionRecord {
  _key: string
  _type?: string
  sectionTitle?: string
  sectionDescription?: string
  sectionLayoutType?: 'normal' | 'hero'
  columns?: number
  heroColumns?: number
  photos?: GalleryPhotoRecord[]
  [key: string]: unknown
}

interface GalleryDocumentValue {
  galleryMode?: GalleryModeValue
  layoutPreset?: string
  photosPerRow?: number
  heroGridColumns?: number
  photos?: GalleryPhotoRecord[]
  sections?: GallerySectionRecord[]
  [key: string]: unknown
}

interface SectorSummary {
  _key: string
  index: number
  label: string
  photoCount: number
}

interface GallerySyncContextValue {
  activeMode: GalleryModeValue
  readOnly: boolean
  sections: SectorSummary[]
  totalPhotosCount: number
  lastActionNotice: string | null
  switchGalleryMode: (nextMode: GalleryModeValue) => void
  movePhotoToSector: (fromSectionKey: string, photoKey: string, toSectionKey: string) => boolean
}

const GallerySyncContext = createContext<GallerySyncContextValue | null>(null)

export function useGallerySyncNotice(): string | null {
  return useContext(GallerySyncContext)?.lastActionNotice ?? null
}

interface SectorPhotoItemContextValue {
  closeModal: () => void
}

const SectorPhotoItemContext = createContext<SectorPhotoItemContextValue | null>(null)

const GALLERY_MODE_CHOICES: Array<{value: GalleryModeValue; title: string; subtitle: string}> = [
  {
    value: 'normal',
    title: '1. Normal Grid (2, 3, 4, 5, or 6 per row)',
    subtitle: 'All photos together in one clean grid.',
  },
  {
    value: 'hero',
    title: '2. 1 Big Photo + Grid Below (1/2, 1/3, 1/4, 1/5, 1/6)',
    subtitle: 'First photo full-width on top, the rest in a grid below.',
  },
  {
    value: 'sections',
    title: '3. Multiple Sectors (Separate Headlines & Photo Uploaders)',
    subtitle: 'Split the gallery into sectors with their own headlines and layouts.',
  },
]

function createRandomKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().replace(/-/g, '').slice(0, 12)
  }
  return Math.random().toString(36).slice(2, 14)
}

function resolveMode(doc: GalleryDocumentValue | undefined): GalleryModeValue {
  if (
    doc?.galleryMode === 'normal' ||
    doc?.galleryMode === 'hero' ||
    doc?.galleryMode === 'sections'
  ) {
    return doc.galleryMode
  }

  const hasSections = Array.isArray(doc?.sections) && doc.sections.length > 0
  const hasPhotos = Array.isArray(doc?.photos) && doc.photos.length > 0
  if (hasSections && !hasPhotos) {
    return 'sections'
  }

  if (doc?.layoutPreset === 'hero-grid' || doc?.layoutPreset === 'grid-hero') {
    return 'hero'
  }

  return 'normal'
}

function formatSectorLabel(section: GallerySectionRecord, index: number): string {
  const title = section.sectionTitle?.trim()
  return title ? `Sector ${index + 1} — ${title}` : `Sector ${index + 1}`
}

function extractSectorAndPhotoKeys(path: Path): {sectionKey: string | null; photoKey: string | null} {
  let sectionKey: string | null = null
  let photoKey: string | null = null

  for (let i = 0; i < path.length - 1; i += 1) {
    const segment = path[i]
    const next = path[i + 1]
    if (segment === 'sections' && next && typeof next === 'object' && '_key' in next) {
      sectionKey = String(next._key)
    }
    if (segment === 'photos' && next && typeof next === 'object' && '_key' in next) {
      photoKey = String(next._key)
    }
  }

  return {sectionKey, photoKey}
}

function buildFallbackOriginalImageUrl(
  assetRef: string,
  projectId?: string,
  dataset?: string,
): string | null {
  if (!projectId || !dataset) return null
  const match = /^image-([a-zA-Z0-9]+)-(\d+x\d+)-([a-zA-Z0-9]+)$/.exec(assetRef)
  if (!match) return null
  const [, assetId, dimensions, ext] = match
  return `https://cdn.sanity.io/images/${projectId}/${dataset}/${assetId}-${dimensions}.${ext}`
}

function triggerBrowserDownload(url: string, filename?: string): void {
  const link = document.createElement('a')
  link.href = url
  if (filename) {
    link.download = filename
  }
  link.rel = 'noopener noreferrer'
  link.style.display = 'none'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}

/**
 * Root document wrapper for Photo Albums & Photo Stories.
 * Keeps photos 100% safe across mode switches and powers 1-click moving of photos between sectors.
 */
export function GalleryDocumentInput(props: ObjectInputProps) {
  const {value, onChange, readOnly, renderDefault} = props
  const doc = (value || {}) as GalleryDocumentValue

  const [lastActionNotice, setLastActionNotice] = useState<string | null>(null)
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const showNotice = useCallback((message: string) => {
    setLastActionNotice(message)
    if (noticeTimerRef.current) {
      clearTimeout(noticeTimerRef.current)
    }
    noticeTimerRef.current = setTimeout(() => {
      setLastActionNotice(null)
    }, 4500)
  }, [])

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) {
        clearTimeout(noticeTimerRef.current)
      }
    }
  }, [])

  const activeMode = resolveMode(doc)
  const rawSections = useMemo(
    () => (Array.isArray(doc.sections) ? doc.sections : []),
    [doc.sections],
  )
  const rawPhotos = useMemo(() => (Array.isArray(doc.photos) ? doc.photos : []), [doc.photos])

  const sections = useMemo<SectorSummary[]>(
    () =>
      rawSections.map((section, index) => ({
        _key: section._key,
        index,
        label: formatSectorLabel(section, index),
        photoCount: Array.isArray(section.photos) ? section.photos.length : 0,
      })),
    [rawSections],
  )

  const totalPhotosCount = useMemo(() => {
    if (activeMode === 'sections') {
      return rawSections.reduce(
        (sum, sec) => sum + (Array.isArray(sec.photos) ? sec.photos.length : 0),
        0,
      )
    }
    return rawPhotos.length
  }, [activeMode, rawPhotos, rawSections])

  const switchGalleryMode = useCallback(
    (nextMode: GalleryModeValue) => {
      if (readOnly || nextMode === activeMode) return

      // Normal Grid <-> 1 Big + Grid both use the same top-level photos array
      if (activeMode !== 'sections' && nextMode !== 'sections') {
        onChange(set(nextMode, ['galleryMode']))
        return
      }

      // Normal/Hero -> Multiple Sectors: carry all uploaded photos into sectors without losing anything
      if (activeMode !== 'sections' && nextMode === 'sections') {
        if (rawSections.length === 0) {
          const firstSector: GallerySectionRecord = {
            _type: 'gallerySection',
            _key: createRandomKey(),
            sectionLayoutType: activeMode === 'hero' ? 'hero' : 'normal',
            columns: activeMode === 'normal' ? doc.photosPerRow || 2 : 3,
            heroColumns: activeMode === 'hero' ? doc.heroGridColumns || 2 : 2,
            photos: rawPhotos,
          }

          onChange([
            set('sections', ['galleryMode']),
            set([firstSector], ['sections']),
            unset(['photos']),
          ])

          if (rawPhotos.length > 0) {
            showNotice(
              `Moved ${rawPhotos.length} photo${rawPhotos.length === 1 ? '' : 's'} into Sector 1.`,
            )
          }
          return
        }

        // Existing sectors already exist (e.g. user switched out and back):
        // preserve each sector's title, layout & photo assignments while syncing any edits/additions/deletions.
        if (rawPhotos.length === 0) {
          onChange(set('sections', ['galleryMode']))
          return
        }

        const photoByKey = new Map<string, GalleryPhotoRecord>()
        for (const photo of rawPhotos) {
          if (photo?._key) {
            photoByKey.set(photo._key, photo)
          }
        }

        const placedKeys = new Set<string>()
        const syncedSections: GallerySectionRecord[] = rawSections.map((section) => {
          const keptPhotos: GalleryPhotoRecord[] = []
          for (const existingPhoto of section.photos || []) {
            if (!existingPhoto?._key) continue
            const latest = photoByKey.get(existingPhoto._key)
            if (latest && !placedKeys.has(latest._key)) {
              placedKeys.add(latest._key)
              keptPhotos.push(latest)
            }
          }
          return {
            ...section,
            photos: keptPhotos,
          }
        })

        // Any newly uploaded photos (not previously assigned to a sector) go into Sector 1
        const unassignedPhotos = rawPhotos.filter((photo) => photo?._key && !placedKeys.has(photo._key))
        if (unassignedPhotos.length > 0) {
          syncedSections[0] = {
            ...syncedSections[0],
            photos: [...(syncedSections[0].photos || []), ...unassignedPhotos],
          }
        }

        onChange([
          set('sections', ['galleryMode']),
          set(syncedSections, ['sections']),
          unset(['photos']),
        ])

        showNotice(
          unassignedPhotos.length > 0
            ? `Synced your sectors and placed ${unassignedPhotos.length} new photo${unassignedPhotos.length === 1 ? '' : 's'} in Sector 1.`
            : 'Restored all photos across your sectors.',
        )
        return
      }

      // Multiple Sectors -> Normal Grid or 1 Big + Grid: combine all sector photos in exact order
      const seenKeys = new Set<string>()
      const combinedPhotos: GalleryPhotoRecord[] = []

      for (const section of rawSections) {
        for (const photo of section.photos || []) {
          if (photo?._key && !seenKeys.has(photo._key)) {
            seenKeys.add(photo._key)
            combinedPhotos.push(photo)
          }
        }
      }

      if (rawSections.length > 0) {
        onChange([set(nextMode, ['galleryMode']), set(combinedPhotos, ['photos'])])
        if (combinedPhotos.length > 0) {
          showNotice(
            `Combined all ${combinedPhotos.length} photo${combinedPhotos.length === 1 ? '' : 's'} into one list.`,
          )
        }
      } else {
        onChange(set(nextMode, ['galleryMode']))
      }
    },
    [activeMode, doc.heroGridColumns, doc.photosPerRow, onChange, rawPhotos, rawSections, readOnly, showNotice],
  )

  const movePhotoToSector = useCallback(
    (fromSectionKey: string, photoKey: string, toSectionKey: string): boolean => {
      if (readOnly || !fromSectionKey || !photoKey || !toSectionKey) return false
      if (fromSectionKey === toSectionKey) return false

      const fromSection = rawSections.find((sec) => sec._key === fromSectionKey)
      const targetIndex = rawSections.findIndex((sec) => sec._key === toSectionKey)
      if (!fromSection || targetIndex === -1) return false

      const targetSection = rawSections[targetIndex]
      const photoToMove = (fromSection.photos || []).find((photo) => photo._key === photoKey)
      if (!photoToMove) return false

      onChange([
        unset(['sections', {_key: fromSectionKey}, 'photos', {_key: photoKey}]),
        setIfMissing([], ['sections', {_key: toSectionKey}, 'photos']),
        insert([photoToMove], 'after', ['sections', {_key: toSectionKey}, 'photos', -1]),
      ])

      showNotice(`Moved photo to ${formatSectorLabel(targetSection, targetIndex)}.`)
      return true
    },
    [onChange, rawSections, readOnly, showNotice],
  )

  const contextValue = useMemo<GallerySyncContextValue>(
    () => ({
      activeMode,
      readOnly: Boolean(readOnly),
      sections,
      totalPhotosCount,
      lastActionNotice,
      switchGalleryMode,
      movePhotoToSector,
    }),
    [
      activeMode,
      lastActionNotice,
      movePhotoToSector,
      readOnly,
      sections,
      switchGalleryMode,
      totalPhotosCount,
    ],
  )

  return (
    <GallerySyncContext.Provider value={contextValue}>
      {renderDefault(props)}
    </GallerySyncContext.Provider>
  )
}

/**
 * Top-of-form ON/OFF toggle for "Show on Website".
 * Treats `undefined` on older albums/stories as ON so 1 click toggles cleanly off/on.
 */
export function ShowOnSiteToggle(props: BooleanInputProps) {
  const {value, onChange, readOnly} = props
  const isVisible = value !== false

  const handleToggle = () => {
    if (readOnly) return
    onChange(set(!isVisible))
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isVisible}
      disabled={readOnly}
      onClick={handleToggle}
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '12px',
        width: '100%',
        padding: '10px 14px',
        borderRadius: '8px',
        border: isVisible
          ? '1px solid rgba(34, 197, 94, 0.45)'
          : '1px solid rgba(239, 68, 68, 0.45)',
        background: isVisible ? 'rgba(34, 197, 94, 0.1)' : 'rgba(239, 68, 68, 0.1)',
        color: 'inherit',
        textAlign: 'left',
        cursor: readOnly ? 'not-allowed' : 'pointer',
        opacity: readOnly ? 0.55 : 1,
      }}
    >
      <span style={{fontSize: '13px', fontWeight: 600}}>
        {isVisible
          ? 'Visible on Website (Click to hide)'
          : 'Hidden from Website (All photos & settings stay saved)'}
      </span>

      <span
        style={{
          padding: '3px 10px',
          borderRadius: '999px',
          fontSize: '11.5px',
          fontWeight: 700,
          letterSpacing: '0.04em',
          background: isVisible ? 'rgba(34, 197, 94, 0.25)' : 'rgba(239, 68, 68, 0.25)',
          color: isVisible ? '#4ade80' : '#f87171',
          flexShrink: 0,
        }}
      >
        {isVisible ? 'ON' : 'OFF'}
      </span>
    </button>
  )
}

/**
 * Custom radio input for "Gallery Layout Mode" that transfers photos cleanly
 * whenever switching between Normal Grid / 1 Big + Grid and Multiple Sectors.
 */
export function GalleryModeInput(props: StringInputProps) {
  const sync = useContext(GallerySyncContext)
  const currentValue = (props.value as GalleryModeValue | undefined) || sync?.activeMode || 'normal'
  const isReadOnly = Boolean(props.readOnly || sync?.readOnly)

  const handleSelect = (nextMode: GalleryModeValue) => {
    if (isReadOnly || nextMode === currentValue) return
    if (sync) {
      sync.switchGalleryMode(nextMode)
    } else {
      props.onChange(set(nextMode))
    }
  }

  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: '8px'}}>
      <div
        role="radiogroup"
        aria-label="Gallery Layout Mode"
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '6px',
        }}
      >
        {GALLERY_MODE_CHOICES.map((choice) => {
          const isSelected = currentValue === choice.value
          return (
            <button
              key={choice.value}
              type="button"
              role="radio"
              aria-checked={isSelected}
              disabled={isReadOnly}
              onClick={() => handleSelect(choice.value)}
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '10px',
                width: '100%',
                textAlign: 'left',
                padding: '10px 12px',
                borderRadius: '6px',
                border: isSelected
                  ? '1px solid rgba(255, 226, 146, 0.7)'
                  : '1px solid rgba(128, 128, 128, 0.28)',
                background: isSelected ? 'rgba(255, 226, 146, 0.1)' : 'transparent',
                color: 'inherit',
                cursor: isReadOnly ? 'not-allowed' : 'pointer',
                opacity: isReadOnly ? 0.55 : 1,
                transition: 'border-color 140ms ease, background 140ms ease',
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  marginTop: '2px',
                  width: '14px',
                  height: '14px',
                  borderRadius: '999px',
                  flexShrink: 0,
                  border: isSelected
                    ? '4px solid #FFE292'
                    : '1.5px solid rgba(128, 128, 128, 0.55)',
                  boxSizing: 'border-box',
                }}
              />
              <span style={{display: 'flex', flexDirection: 'column', gap: '2px'}}>
                <span style={{fontSize: '13px', fontWeight: isSelected ? 600 : 500}}>
                  {choice.title}
                </span>
                <span style={{fontSize: '11.5px', opacity: 0.7}}>{choice.subtitle}</span>
              </span>
            </button>
          )
        })}
      </div>

      {sync?.lastActionNotice && (
        <div
          style={{
            padding: '8px 11px',
            borderRadius: '6px',
            border: '1px solid rgba(255, 226, 146, 0.55)',
            background: 'rgba(255, 226, 146, 0.14)',
            fontSize: '12px',
          }}
        >
          {sync.lastActionNotice}
        </div>
      )}
    </div>
  )
}

const menuRowStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  width: '100%',
  textAlign: 'left',
  padding: '8px 10px',
  borderRadius: '5px',
  border: 'none',
  background: 'transparent',
  color: '#f3f4f6',
  fontSize: '13px',
  lineHeight: 1.25,
  cursor: 'pointer',
}

interface SectorGridDragContextValue {
  dragIndex: number | null
  dragOverIndex: number | null
  onDragStart: (index: number) => void
  onDragOver: (index: number, event: React.DragEvent<HTMLDivElement>) => void
  onDrop: (index: number) => void
  onDragEnd: () => void
}

const SectorGridDragContext = createContext<SectorGridDragContextValue | null>(null)

interface SectorPhotoCardProps {
  itemProps: Omit<ObjectItemProps, 'renderDefault'>
}

/**
 * Single thumbnail card inside a 4-column Photos / Sector Photos grid:
 * - Click thumbnail -> opens Sanity's native EditPortal (crop, hotspot, slideshow, alt text)
 * - Drag thumbnail -> reorders inside the list
 * - Click `⋯` -> opens Remove, Copy, Duplicate, Download original (+ Move to sector inside Sectors)
 */
function SectorPhotoGridCard({itemProps}: SectorPhotoCardProps) {
  const {
    index,
    value,
    path,
    readOnly,
    open,
    focused,
    onOpen,
    onClose,
    onRemove,
    onCopy,
    onInsert,
    schemaType,
    children,
    inputProps,
  } = itemProps
  const sync = useContext(GallerySyncContext)
  const drag = useContext(SectorGridDragContext)
  const sanityClient = useClient({apiVersion: '2025-01-01'})
  const isDragging = drag?.dragIndex === index
  const isDragOver =
    drag?.dragOverIndex === index && drag?.dragIndex !== null && drag?.dragIndex !== index

  const [menuOpen, setMenuOpen] = useState(false)
  const [menuPos, setMenuPos] = useState<{top: number; left: number} | null>(null)
  const [hoveredKey, setHoveredKey] = useState<string | null>(null)
  const [isDownloading, setIsDownloading] = useState(false)
  const buttonRef = useRef<HTMLButtonElement | null>(null)
  const menuRef = useRef<HTMLDivElement | null>(null)

  const {sectionKey, photoKey} = extractSectorAndPhotoKeys(path)
  const resolvedPhotoKey = photoKey || value?._key || null
  const photoAssetRef =
    (value as GalleryPhotoRecord | undefined)?.asset?._ref || null
  const isReadOnly = Boolean(readOnly || sync?.readOnly)
  const otherSectors = useMemo(
    () =>
      sectionKey
        ? (sync?.sections || []).filter((sector) => sector._key !== sectionKey)
        : [],
    [sectionKey, sync?.sections],
  )

  const itemContextValue = useMemo<SectorPhotoItemContextValue>(
    () => ({
      closeModal: onClose,
    }),
    [onClose],
  )

  const closeMenu = useCallback(() => {
    setMenuOpen(false)
    setHoveredKey(null)
  }, [])

  useEffect(() => {
    if (!menuOpen) return

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node | null
      if (menuRef.current?.contains(target) || buttonRef.current?.contains(target)) {
        return
      }
      closeMenu()
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeMenu()
      }
    }

    const handleScrollOrResize = () => {
      closeMenu()
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    window.addEventListener('scroll', handleScrollOrResize, true)
    window.addEventListener('resize', handleScrollOrResize)

    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('scroll', handleScrollOrResize, true)
      window.removeEventListener('resize', handleScrollOrResize)
    }
  }, [closeMenu, menuOpen])

  const handleToggleMenu = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation()
    if (menuOpen) {
      closeMenu()
      return
    }
    const rect = event.currentTarget.getBoundingClientRect()
    const menuWidth = 225
    const estimatedHeight = 186 + (otherSectors.length > 0 ? 32 + otherSectors.length * 36 : 0)
    const openUpward = rect.bottom + estimatedHeight > window.innerHeight - 12
    const left = Math.max(
      12,
      Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 12),
    )
    const top = openUpward
      ? Math.max(12, rect.top - estimatedHeight - 6)
      : rect.bottom + 6

    setMenuPos({top, left})
    setMenuOpen(true)
  }

  const handleRemove = () => {
    closeMenu()
    onRemove()
  }

  const handleCopy = () => {
    closeMenu()
    onCopy({items: [{...value, _key: createRandomKey()}]})
  }

  const handleDuplicate = () => {
    closeMenu()
    onInsert({
      items: [{...value, _key: createRandomKey()}],
      position: 'after',
    })
  }

  const handleDownloadOriginal = async () => {
    if (!photoAssetRef || isDownloading) return
    setIsDownloading(true)
    closeMenu()

    try {
      const assetMeta = await sanityClient.fetch<{
        url?: string
        originalFilename?: string
      } | null>(`*[_id == $id][0]{url, originalFilename}`, {id: photoAssetRef})

      const config = sanityClient.config()
      const baseUrl =
        assetMeta?.url ||
        buildFallbackOriginalImageUrl(photoAssetRef, config.projectId, config.dataset)

      if (!baseUrl) return

      const filename = assetMeta?.originalFilename?.trim()
      const downloadUrl = filename
        ? `${baseUrl}?dl=${encodeURIComponent(filename)}`
        : `${baseUrl}?dl=`

      triggerBrowserDownload(downloadUrl, filename || undefined)
    } catch {
      const config = sanityClient.config()
      const fallbackUrl = buildFallbackOriginalImageUrl(
        photoAssetRef,
        config.projectId,
        config.dataset,
      )
      if (fallbackUrl) {
        triggerBrowserDownload(`${fallbackUrl}?dl=`)
      }
    } finally {
      setIsDownloading(false)
    }
  }

  const handleMoveToSector = (targetSectionKey: string) => {
    closeMenu()
    if (!sync || !sectionKey || !resolvedPhotoKey) return
    sync.movePhotoToSector(sectionKey, resolvedPhotoKey, targetSectionKey)
  }

  return (
    <SectorPhotoItemContext.Provider value={itemContextValue}>
      <div
        draggable={!isReadOnly}
        onDragStart={() => drag?.onDragStart(index)}
        onDragOver={(event) => drag?.onDragOver(index, event)}
        onDrop={() => drag?.onDrop(index)}
        onDragEnd={() => drag?.onDragEnd()}
        style={{
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          borderRadius: '6px',
          border: isDragOver
            ? '1px solid #FFE292'
            : open || focused
              ? '1px solid rgba(255, 226, 146, 0.55)'
              : '1px solid rgba(128, 128, 128, 0.28)',
          background: 'rgba(128, 128, 128, 0.04)',
          overflow: 'hidden',
          opacity: isDragging ? 0.45 : 1,
          transition: 'border-color 120ms ease, opacity 120ms ease',
        }}
      >
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation()
            onOpen()
          }}
          title="Click to edit photo or drag to reorder"
          style={{
            display: 'block',
            width: '100%',
            padding: '4px 4px 0',
            border: 'none',
            background: 'transparent',
            color: 'inherit',
            cursor: isReadOnly ? 'pointer' : 'grab',
            textAlign: 'left',
          }}
        >
          {inputProps.renderPreview({
            schemaType,
            value,
            layout: 'media',
          })}
        </button>

        {!isReadOnly && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              padding: '3px 5px 5px',
            }}
          >
            <button
              ref={buttonRef}
              type="button"
              aria-label="Photo actions"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onMouseDown={(event) => event.stopPropagation()}
              onClick={handleToggleMenu}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '28px',
                height: '24px',
                borderRadius: '4px',
                border: menuOpen
                  ? '1px solid rgba(255, 226, 146, 0.55)'
                  : '1px solid transparent',
                background: menuOpen ? 'rgba(255, 226, 146, 0.14)' : 'transparent',
                color: 'inherit',
                cursor: 'pointer',
                fontSize: '15px',
                lineHeight: 1,
                opacity: menuOpen ? 1 : 0.78,
              }}
            >
              ⋯
            </button>
          </div>
        )}

        {open && (
          <EditPortal
            header={readOnly ? 'View Photo' : 'Edit Photo'}
            type="dialog"
            width={1}
            id={value._key}
            onClose={onClose}
            autofocus={focused}
          >
            {children}
          </EditPortal>
        )}

        {menuOpen &&
          menuPos &&
          typeof document !== 'undefined' &&
          createPortal(
            <div
              ref={menuRef}
              role="menu"
              onMouseDown={(event) => event.stopPropagation()}
              style={{
                position: 'fixed',
                top: `${menuPos.top}px`,
                left: `${menuPos.left}px`,
                width: '225px',
                maxHeight: '320px',
                overflowY: 'auto',
                zIndex: 99999,
                padding: '5px',
                borderRadius: '8px',
                background: '#1c1e24',
                border: '1px solid rgba(255, 255, 255, 0.14)',
                boxShadow: '0 12px 32px rgba(0, 0, 0, 0.45)',
              }}
            >
              <button
                type="button"
                role="menuitem"
                onClick={handleRemove}
                onMouseEnter={() => setHoveredKey('remove')}
                onMouseLeave={() => setHoveredKey(null)}
                style={{
                  ...menuRowStyle,
                  color: '#f87171',
                  background:
                    hoveredKey === 'remove' ? 'rgba(248, 113, 113, 0.14)' : 'transparent',
                }}
              >
                Remove
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={handleCopy}
                onMouseEnter={() => setHoveredKey('copy')}
                onMouseLeave={() => setHoveredKey(null)}
                style={{
                  ...menuRowStyle,
                  background: hoveredKey === 'copy' ? 'rgba(255, 255, 255, 0.09)' : 'transparent',
                }}
              >
                Copy
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={handleDuplicate}
                onMouseEnter={() => setHoveredKey('duplicate')}
                onMouseLeave={() => setHoveredKey(null)}
                style={{
                  ...menuRowStyle,
                  background:
                    hoveredKey === 'duplicate' ? 'rgba(255, 255, 255, 0.09)' : 'transparent',
                }}
              >
                Duplicate
              </button>

              {photoAssetRef && (
                <button
                  type="button"
                  role="menuitem"
                  disabled={isDownloading}
                  onClick={() => void handleDownloadOriginal()}
                  onMouseEnter={() => setHoveredKey('download')}
                  onMouseLeave={() => setHoveredKey(null)}
                  style={{
                    ...menuRowStyle,
                    color: '#FFE292',
                    background:
                      hoveredKey === 'download' ? 'rgba(255, 226, 146, 0.14)' : 'transparent',
                    opacity: isDownloading ? 0.6 : 1,
                  }}
                >
                  {isDownloading ? 'Preparing download…' : '↓ Download original'}
                </button>
              )}

              {otherSectors.length > 0 && (
                <>
                  <div
                    style={{
                      height: '1px',
                      margin: '5px 4px',
                      background: 'rgba(255, 255, 255, 0.12)',
                    }}
                  />
                  <div
                    style={{
                      padding: '4px 10px 3px',
                      fontSize: '10.5px',
                      fontWeight: 600,
                      letterSpacing: '0.05em',
                      textTransform: 'uppercase',
                      color: '#FFE292',
                      opacity: 0.9,
                    }}
                  >
                    Move to sector
                  </div>
                  {otherSectors.map((sector) => {
                    const key = `move-${sector._key}`
                    return (
                      <button
                        key={sector._key}
                        type="button"
                        role="menuitem"
                        onClick={() => handleMoveToSector(sector._key)}
                        onMouseEnter={() => setHoveredKey(key)}
                        onMouseLeave={() => setHoveredKey(null)}
                        style={{
                          ...menuRowStyle,
                          background:
                            hoveredKey === key ? 'rgba(255, 226, 146, 0.16)' : 'transparent',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                        title={`Move to ${sector.label}`}
                      >
                        <span
                          style={{
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          → {sector.label}
                        </span>
                      </button>
                    )
                  })}
                </>
              )}
            </div>,
            document.body,
          )}
      </div>
    </SectorPhotoItemContext.Provider>
  )
}

const COLLAPSED_GRID_LIMIT = 8

/**
 * Custom 4-column Photos array input used for BOTH top-level Photos and Sector Photos:
 * Sanity's built-in grid array ignores custom `components.item`, so we render
 * the 4-column grid directly using Sanity's `ArrayOfObjectsItem` — giving every photo
 * a native crop/edit modal, drag-to-reorder, `+ Add item`, `+ Upload multiple photos`,
 * AND our custom `⋯` menu with `↓ Download original` (and `Move to sector` inside Sectors)
 * right underneath Remove / Copy / Duplicate!
 */
export function SectorPhotosInput(props: ArrayOfObjectsInputProps) {
  const {
    members,
    onChange,
    onItemAppend,
    onItemMove,
    readOnly,
    renderAnnotation,
    renderBlock,
    renderField,
    renderInlineBlock,
    renderInput,
    renderPreview,
  } = props

  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null)
  const [showAllItems, setShowAllItems] = useState(false)

  const itemMembers = useMemo(
    () => members.filter((member) => member.kind === 'item'),
    [members],
  )

  const hasOverflow = itemMembers.length > COLLAPSED_GRID_LIMIT
  const visibleMembers =
    hasOverflow && !showAllItems ? itemMembers.slice(0, COLLAPSED_GRID_LIMIT) : itemMembers

  const handleDragStart = useCallback((index: number) => {
    setDragIndex(index)
  }, [])

  const handleDragOver = useCallback(
    (index: number, event: React.DragEvent<HTMLDivElement>) => {
      event.preventDefault()
      setDragOverIndex((prev) => (prev === index ? prev : index))
    },
    [],
  )

  const handleDrop = useCallback(
    (index: number) => {
      setDragIndex((currentDrag) => {
        if (currentDrag !== null && currentDrag !== index) {
          onItemMove({fromIndex: currentDrag, toIndex: index})
        }
        return null
      })
      setDragOverIndex(null)
    },
    [onItemMove],
  )

  const handleDragEnd = useCallback(() => {
    setDragIndex(null)
    setDragOverIndex(null)
  }, [])

  const dragContextValue = useMemo<SectorGridDragContextValue>(
    () => ({
      dragIndex,
      dragOverIndex,
      onDragStart: handleDragStart,
      onDragOver: handleDragOver,
      onDrop: handleDrop,
      onDragEnd: handleDragEnd,
    }),
    [dragIndex, dragOverIndex, handleDragEnd, handleDragOver, handleDragStart, handleDrop],
  )

  const renderSectorItem = useCallback(
    (itemProps: Omit<ObjectItemProps, 'renderDefault'>) => (
      <SectorPhotoGridCard itemProps={itemProps} />
    ),
    [],
  )

  const handleAddSingleItem = () => {
    if (readOnly) return
    const newItem: GalleryPhotoRecord = {
      _type: 'galleryPhoto',
      _key: createRandomKey(),
      includeInSlideshow: true,
    }
    onItemAppend(newItem)
  }

  return (
    <SectorGridDragContext.Provider value={dragContextValue}>
      <div style={{display: 'flex', flexDirection: 'column', gap: '8px'}}>
        {itemMembers.length === 0 ? (
          <div
            style={{
              padding: '14px',
              textAlign: 'center',
              fontSize: '13px',
              opacity: 0.65,
              borderRadius: '6px',
              border: '1px solid rgba(128, 128, 128, 0.28)',
            }}
          >
            No photos yet
          </div>
        ) : (
          <>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                gap: '10px',
                padding: '8px',
                borderRadius: '6px',
                border: '1px solid rgba(128, 128, 128, 0.28)',
              }}
            >
              {visibleMembers.map((member) => (
                <ArrayOfObjectsItem
                  key={member.key}
                  member={member}
                  renderAnnotation={renderAnnotation}
                  renderBlock={renderBlock}
                  renderInlineBlock={renderInlineBlock}
                  renderField={renderField}
                  renderInput={renderInput}
                  renderPreview={renderPreview}
                  renderItem={renderSectorItem}
                />
              ))}
            </div>

            {hasOverflow && (
              <button
                type="button"
                onClick={() => setShowAllItems((prev) => !prev)}
                style={{
                  width: '100%',
                  padding: '6px 10px',
                  borderRadius: '4px',
                  border: 'none',
                  background: 'transparent',
                  color: 'inherit',
                  fontSize: '12.5px',
                  opacity: 0.78,
                  cursor: 'pointer',
                }}
              >
                {showAllItems
                  ? 'Show fewer ↑'
                  : `Show all ${itemMembers.length} items ↓`}
              </button>
            )}
          </>
        )}

        {!readOnly && (
          <button
            type="button"
            onClick={handleAddSingleItem}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              padding: '9px 14px',
              borderRadius: '4px',
              border: '1px solid rgba(128, 128, 128, 0.32)',
              background: 'transparent',
              color: 'inherit',
              fontSize: '13px',
              fontWeight: 500,
              lineHeight: 1.2,
              cursor: 'pointer',
            }}
          >
            + Add item
          </button>
        )}

        <MultiImageUploadControls onChange={onChange} readOnly={readOnly} />
      </div>
    </SectorGridDragContext.Provider>
  )
}

/**
 * Adds a "Move to Another Sector" bar right inside a Sector photo's edit modal
 * when you press/click the image. Keeps the photo's crop, hotspot, alt text, and slideshow toggle.
 */
export function SectorPhotoModalInput(props: ObjectInputProps) {
  const sync = useContext(GallerySyncContext)
  const itemContext = useContext(SectorPhotoItemContext)

  const {sectionKey, photoKey} = extractSectorAndPhotoKeys(props.path)
  const resolvedPhotoKey =
    photoKey ||
    (props.value && typeof props.value === 'object' && '_key' in props.value
      ? String((props.value as {_key?: unknown})._key || '')
      : null)

  const sections = sync?.sections || []
  const isReadOnly = Boolean(props.readOnly || sync?.readOnly)

  const handleMove = (targetSectionKey: string) => {
    if (!sync || !sectionKey || !resolvedPhotoKey) return
    if (targetSectionKey === sectionKey) return
    itemContext?.closeModal()
    sync.movePhotoToSector(sectionKey, resolvedPhotoKey, targetSectionKey)
  }

  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: '16px'}}>
      {sync && sectionKey && resolvedPhotoKey && sections.length > 0 && (
        <div
          style={{
            padding: '12px 14px',
            borderRadius: '8px',
            border: '1px solid rgba(128, 128, 128, 0.28)',
            background: 'rgba(128, 128, 128, 0.06)',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          <div style={{fontSize: '12.5px', fontWeight: 600}}>Move Photo to Sector</div>

          {sections.length === 1 ? (
            <div style={{fontSize: '12px', opacity: 0.72}}>
              This gallery currently has 1 sector. Add another sector to move this photo into it.
            </div>
          ) : (
            <>
              <div style={{fontSize: '11.5px', opacity: 0.72}}>
                Click any other sector to move this photo there with its crop, slideshow setting,
                and description intact.
              </div>
              <div style={{display: 'flex', flexWrap: 'wrap', gap: '6px'}}>
                {sections.map((sector) => {
                  const isCurrent = sector._key === sectionKey
                  return (
                    <button
                      key={sector._key}
                      type="button"
                      disabled={isReadOnly || isCurrent}
                      onClick={() => handleMove(sector._key)}
                      style={{
                        padding: '6px 10px',
                        borderRadius: '6px',
                        fontSize: '12px',
                        fontWeight: isCurrent ? 600 : 500,
                        border: isCurrent
                          ? '1px solid rgba(255, 226, 146, 0.75)'
                          : '1px solid rgba(128, 128, 128, 0.35)',
                        background: isCurrent ? 'rgba(255, 226, 146, 0.16)' : 'transparent',
                        color: 'inherit',
                        cursor: isReadOnly || isCurrent ? 'default' : 'pointer',
                        opacity: isReadOnly && !isCurrent ? 0.45 : 1,
                      }}
                    >
                      {isCurrent ? `${sector.label} (Current)` : `→ ${sector.label}`}
                    </button>
                  )
                })}
              </div>
            </>
          )}
        </div>
      )}

      {props.renderDefault(props)}
    </div>
  )
}
