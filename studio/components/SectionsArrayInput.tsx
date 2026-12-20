import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
} from 'react'
import {
  insert,
  setIfMissing,
  unset,
  type ArrayInputFunctionsProps,
  type ArrayOfObjectsInputProps,
  type ArraySchemaType,
  type ObjectItemProps,
} from 'sanity'
import {useGallerySyncNotice} from './GalleryModeManager'

interface SectorItemValue {
  _key: string
  _type?: string
  sectionTitle?: string
  sectionDescription?: string
  sectionLayoutType?: 'normal' | 'hero'
  columns?: number
  heroColumns?: number
  photos?: unknown[]
}

const COLLAPSED_STORAGE_KEY = 'gagalens-collapsed-sectors'

function readCollapsedMap(): Record<string, boolean> {
  if (typeof window === 'undefined') return {}
  try {
    const raw = window.sessionStorage.getItem(COLLAPSED_STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, boolean>) : {}
  } catch {
    return {}
  }
}

function writeCollapsedMap(map: Record<string, boolean>): void {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.setItem(COLLAPSED_STORAGE_KEY, JSON.stringify(map))
  } catch {
    // Ignore storage quota / private-mode errors
  }
}

interface SectorOrderContextValue {
  totalCount: number
  onMove: (fromIndex: number, toIndex: number) => void
  collapsedKeys: Record<string, boolean>
  toggleCollapsed: (sectorKey: string) => void
}

const SectorOrderContext = createContext<SectorOrderContextValue>({
  totalCount: 0,
  onMove: () => undefined,
  collapsedKeys: {},
  toggleCollapsed: () => undefined,
})

function createRandomKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().replace(/-/g, '').slice(0, 12)
  }
  return Math.random().toString(36).slice(2, 14)
}

function isSectorEmpty(item: SectorItemValue): boolean {
  const hasTitle = Boolean(item.sectionTitle && item.sectionTitle.trim().length > 0)
  const hasDescription = Boolean(
    item.sectionDescription && item.sectionDescription.trim().length > 0,
  )
  const hasPhotos = Array.isArray(item.photos) && item.photos.length > 0
  return !hasTitle && !hasDescription && !hasPhotos
}

const smallButtonStyle: CSSProperties = {
  padding: '5px 10px',
  borderRadius: '5px',
  border: '1px solid rgba(128, 128, 128, 0.35)',
  background: 'transparent',
  color: 'inherit',
  cursor: 'pointer',
  fontSize: '12px',
  lineHeight: 1.2,
}

function AddSectorArrayFunctions(props: ArrayInputFunctionsProps<{_key: string}, ArraySchemaType>) {
  const {onItemAppend, readOnly} = props

  if (readOnly) return null

  const handleAddSector = () => {
    const newSector: SectorItemValue = {
      _type: 'gallerySection',
      _key: createRandomKey(),
      sectionLayoutType: 'normal',
      columns: 3,
      heroColumns: 2,
      photos: [],
    }
    onItemAppend(newSector)
  }

  return (
    <button
      type="button"
      onClick={handleAddSector}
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
      + Add sector
    </button>
  )
}

/**
 * Custom Sanity array input for "Photo Sectors":
 * lets Gaga type a sector count (e.g. 3) to spawn or trim inline sector uploaders at once.
 */
export function SectionsArrayInput(props: ArrayOfObjectsInputProps) {
  const {value, onChange, onItemMove, readOnly, renderDefault} = props
  const currentItems = useMemo(
    () => (Array.isArray(value) ? (value as SectorItemValue[]) : []),
    [value],
  )

  const [countInput, setCountInput] = useState<string>(String(currentItems.length))
  const [notice, setNotice] = useState<string | null>(null)
  const [collapsedKeys, setCollapsedKeys] = useState<Record<string, boolean>>(readCollapsedMap)
  const syncNotice = useGallerySyncNotice()

  const toggleCollapsed = useCallback((sectorKey: string) => {
    setCollapsedKeys((prev) => {
      const next = {...prev}
      if (next[sectorKey]) {
        delete next[sectorKey]
      } else {
        next[sectorKey] = true
      }
      writeCollapsedMap(next)
      return next
    })
  }, [])

  useEffect(() => {
    setCountInput(String(currentItems.length))
  }, [currentItems.length])

  const applyTargetCount = useCallback(
    (rawTarget: number) => {
      if (readOnly || Number.isNaN(rawTarget)) return

      const target = Math.max(0, Math.min(20, Math.floor(rawTarget)))
      if (target === currentItems.length) {
        setCountInput(String(target))
        setNotice(null)
        return
      }

      if (target > currentItems.length) {
        const delta = target - currentItems.length
        const newSectors: SectorItemValue[] = Array.from({length: delta}, () => ({
          _type: 'gallerySection',
          _key: createRandomKey(),
          sectionLayoutType: 'normal',
          columns: 3,
          heroColumns: 2,
          photos: [],
        }))

        setNotice(null)
        onChange([setIfMissing([]), insert(newSectors, 'after', [-1])])
        return
      }

      // Reduce only empty trailing sectors automatically so uploaded photos are never lost by a typo
      const keysToRemove: string[] = []
      let blockedSectorNumber: number | null = null

      for (let i = currentItems.length - 1; i >= target; i -= 1) {
        const sector = currentItems[i]
        if (!sector) continue

        if (!isSectorEmpty(sector)) {
          blockedSectorNumber = i + 1
          break
        }
        keysToRemove.push(sector._key)
      }

      if (keysToRemove.length > 0) {
        onChange(keysToRemove.map((key) => unset([{_key: key}])))
      }

      if (blockedSectorNumber !== null) {
        setNotice(
          `Sector ${blockedSectorNumber} has content — use its Remove button if you want to delete it.`,
        )
        setCountInput(String(currentItems.length - keysToRemove.length))
      } else {
        setNotice(null)
      }
    },
    [currentItems, onChange, readOnly],
  )

  const handleMove = useCallback(
    (fromIndex: number, toIndex: number) => {
      if (readOnly) return
      if (toIndex < 0 || toIndex >= currentItems.length) return
      onItemMove({fromIndex, toIndex})
    },
    [currentItems.length, onItemMove, readOnly],
  )

  const orderContextValue = useMemo<SectorOrderContextValue>(
    () => ({
      totalCount: currentItems.length,
      onMove: handleMove,
      collapsedKeys,
      toggleCollapsed,
    }),
    [collapsedKeys, currentItems.length, handleMove, toggleCollapsed],
  )

  return (
    <SectorOrderContext.Provider value={orderContextValue}>
      <div style={{display: 'flex', flexDirection: 'column', gap: '12px'}}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            padding: '12px 14px',
            borderRadius: '8px',
            border: '1px solid rgba(128, 128, 128, 0.28)',
            background: 'rgba(128, 128, 128, 0.06)',
          }}
        >
          <div style={{flex: '1 1 220px'}}>
            <div style={{fontSize: '13px', fontWeight: 600}}>How many sectors?</div>
            <div style={{fontSize: '12px', opacity: 0.7, marginTop: '2px'}}>
              Type a number like 3 — each sector gets its own headline, row layout, and photo
              uploader.
            </div>
          </div>

          <div style={{display: 'flex', alignItems: 'center', gap: '6px'}}>
            <button
              type="button"
              disabled={readOnly || currentItems.length <= 0}
              onClick={() => applyTargetCount(currentItems.length - 1)}
              aria-label="Decrease sector count"
              style={{
                ...smallButtonStyle,
                width: '32px',
                height: '32px',
                padding: 0,
                fontSize: '15px',
                opacity: readOnly || currentItems.length <= 0 ? 0.4 : 1,
                cursor: readOnly || currentItems.length <= 0 ? 'not-allowed' : 'pointer',
              }}
            >
              -
            </button>

            <input
              type="number"
              min={0}
              max={20}
              disabled={readOnly}
              value={countInput}
              onChange={(event) => {
                const raw = event.target.value
                setCountInput(raw)
                if (raw.trim() === '') return
                const parsed = Number.parseInt(raw, 10)
                if (!Number.isNaN(parsed) && String(parsed) === raw.trim()) {
                  applyTargetCount(parsed)
                }
              }}
              onBlur={() => {
                const parsed = Number.parseInt(countInput, 10)
                if (Number.isNaN(parsed)) {
                  setCountInput(String(currentItems.length))
                } else {
                  applyTargetCount(parsed)
                }
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  const parsed = Number.parseInt(countInput, 10)
                  if (!Number.isNaN(parsed)) {
                    applyTargetCount(parsed)
                  }
                }
              }}
              aria-label="Number of sectors"
              style={{
                width: '62px',
                height: '32px',
                textAlign: 'center',
                borderRadius: '5px',
                border: '1px solid rgba(128, 128, 128, 0.35)',
                background: 'transparent',
                color: 'inherit',
                fontSize: '13px',
                fontWeight: 600,
              }}
            />

            <button
              type="button"
              disabled={readOnly || currentItems.length >= 20}
              onClick={() => applyTargetCount(currentItems.length + 1)}
              aria-label="Increase sector count"
              style={{
                ...smallButtonStyle,
                width: '32px',
                height: '32px',
                padding: 0,
                fontSize: '15px',
                opacity: readOnly || currentItems.length >= 20 ? 0.4 : 1,
                cursor: readOnly || currentItems.length >= 20 ? 'not-allowed' : 'pointer',
              }}
            >
              +
            </button>
          </div>
        </div>

        {(notice || syncNotice) && (
          <div
            style={{
              padding: '9px 12px',
              borderRadius: '6px',
              border: '1px solid rgba(234, 179, 8, 0.45)',
              background: 'rgba(255, 226, 146, 0.14)',
              fontSize: '12px',
            }}
          >
            {notice || syncNotice}
          </div>
        )}

        {renderDefault({
          ...props,
          arrayFunctions: AddSectorArrayFunctions,
        })}
      </div>
    </SectorOrderContext.Provider>
  )
}

/**
 * Renders each Sector card completely inline inside the document form
 * (headline, row layout, and drag-and-drop photo uploader right on the page — no modal popup).
 */
export function InlineSectorItem(props: ObjectItemProps) {
  const {index, value, readOnly, onRemove, children} = props
  const {totalCount, onMove, collapsedKeys, toggleCollapsed} = useContext(SectorOrderContext)
  const sectorValue = value as SectorItemValue | undefined
  const sectorKey = sectorValue?._key || String(index)

  const isExpanded = !collapsedKeys[sectorKey]
  const [confirmRemove, setConfirmRemove] = useState(false)

  const sectorTitle = sectorValue?.sectionTitle?.trim() || ''
  const photoCount = Array.isArray(sectorValue?.photos) ? sectorValue.photos.length : 0

  useEffect(() => {
    if (photoCount === 0) {
      setConfirmRemove(false)
    }
  }, [photoCount])

  const handleRemoveClick = () => {
    if (readOnly) return
    if (photoCount > 0 && !confirmRemove) {
      setConfirmRemove(true)
      return
    }
    onRemove()
  }

  return (
    <div
      style={{
        border: '1px solid rgba(128, 128, 128, 0.28)',
        borderRadius: '8px',
        marginBottom: '12px',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          padding: '10px 14px',
          background: 'rgba(128, 128, 128, 0.07)',
          borderBottom: isExpanded ? '1px solid rgba(128, 128, 128, 0.2)' : 'none',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '8px',
            minWidth: 0,
          }}
        >
          <span style={{fontSize: '13px', fontWeight: 600}}>
            Sector {index + 1}
            {sectorTitle ? ` — ${sectorTitle}` : ''}
          </span>

          <span
            style={{
              fontSize: '11px',
              padding: '2px 7px',
              borderRadius: '999px',
              border: '1px solid rgba(128, 128, 128, 0.28)',
              opacity: 0.8,
            }}
          >
            {photoCount} {photoCount === 1 ? 'photo' : 'photos'}
          </span>
        </div>

        <div style={{display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap'}}>
          <button
            type="button"
            disabled={readOnly || index === 0}
            onClick={() => onMove(index, index - 1)}
            title="Move sector up"
            aria-label={`Move Sector ${index + 1} up`}
            style={{
              ...smallButtonStyle,
              opacity: readOnly || index === 0 ? 0.35 : 1,
              cursor: readOnly || index === 0 ? 'not-allowed' : 'pointer',
            }}
          >
            ↑
          </button>

          <button
            type="button"
            disabled={readOnly || index >= totalCount - 1}
            onClick={() => onMove(index, index + 1)}
            title="Move sector down"
            aria-label={`Move Sector ${index + 1} down`}
            style={{
              ...smallButtonStyle,
              opacity: readOnly || index >= totalCount - 1 ? 0.35 : 1,
              cursor: readOnly || index >= totalCount - 1 ? 'not-allowed' : 'pointer',
            }}
          >
            ↓
          </button>

          <button
            type="button"
            onClick={() => toggleCollapsed(sectorKey)}
            style={smallButtonStyle}
          >
            {isExpanded ? 'Hide' : 'Show'}
          </button>

          {confirmRemove ? (
            <>
              <button
                type="button"
                disabled={readOnly}
                onClick={handleRemoveClick}
                style={{
                  ...smallButtonStyle,
                  border: '1px solid rgba(239, 68, 68, 0.6)',
                  background: 'rgba(239, 68, 68, 0.14)',
                  color: '#ef4444',
                  fontWeight: 600,
                }}
              >
                Confirm Remove?
              </button>
              <button
                type="button"
                onClick={() => setConfirmRemove(false)}
                style={smallButtonStyle}
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={readOnly}
              onClick={handleRemoveClick}
              style={{
                ...smallButtonStyle,
                border: '1px solid rgba(239, 68, 68, 0.35)',
                color: '#ef4444',
                opacity: readOnly ? 0.35 : 1,
                cursor: readOnly ? 'not-allowed' : 'pointer',
              }}
            >
              Remove
            </button>
          )}
        </div>
      </div>

      {isExpanded && <div style={{padding: '14px'}}>{children}</div>}
    </div>
  )
}
