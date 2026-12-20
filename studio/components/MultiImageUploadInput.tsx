import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from 'react'
import {insert, setIfMissing, useClient, type ArrayOfObjectsInputProps} from 'sanity'

const UPLOAD_CONCURRENCY = 3
const IMAGE_EXTENSION_RE = /\.(jpe?g|png|webp|gif|avif|heic|heif|bmp|tiff?)$/i

interface UploadedPhotoItem {
  _type: 'galleryPhoto'
  _key: string
  includeInSlideshow: boolean
  asset: {
    _type: 'reference'
    _ref: string
  }
}

function createRandomKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().replace(/-/g, '').slice(0, 12)
  }
  return Math.random().toString(36).slice(2, 14)
}

function isImageFile(file: File): boolean {
  if (file.type && file.type.startsWith('image/')) {
    return true
  }
  return IMAGE_EXTENSION_RE.test(file.name)
}

interface MultiImageUploadControlsProps {
  onChange: ArrayOfObjectsInputProps['onChange']
  readOnly?: boolean
}

/**
 * Reusable "+ Upload multiple photos" button + progress bar + drag-and-drop target
 * used by both standard Photos arrays and Sector Photos grids.
 */
export function MultiImageUploadControls({onChange, readOnly}: MultiImageUploadControlsProps) {
  const sanityClient = useClient({apiVersion: '2025-01-01'})

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const isMountedRef = useRef(true)

  const [isUploading, setIsUploading] = useState(false)
  const [isDragActive, setIsDragActive] = useState(false)
  const [completedCount, setCompletedCount] = useState(0)
  const [totalCount, setTotalCount] = useState(0)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
    }
  }, [])

  const uploadFiles = useCallback(
    async (rawFiles: FileList | File[]) => {
      if (readOnly || isUploading) return

      const allFiles = Array.from(rawFiles)
      if (allFiles.length === 0) return

      const imageFiles = allFiles
        .filter(isImageFile)
        .sort((a, b) => a.name.localeCompare(b.name, undefined, {numeric: true, sensitivity: 'base'}))

      const skippedCount = allFiles.length - imageFiles.length
      if (imageFiles.length === 0) {
        setErrorMessage('No image files were found in your selection.')
        setStatusMessage(null)
        return
      }

      setIsUploading(true)
      setCompletedCount(0)
      setTotalCount(imageFiles.length)
      setStatusMessage(null)
      setErrorMessage(null)

      const results: Array<UploadedPhotoItem | null> = new Array(imageFiles.length).fill(null)
      const failedNames: string[] = []
      let nextIndex = 0
      let finishedSoFar = 0

      const runWorker = async () => {
        while (true) {
          const currentIndex = nextIndex
          nextIndex += 1
          if (currentIndex >= imageFiles.length) break

          const file = imageFiles[currentIndex]
          try {
            const uploadedAsset = await sanityClient.assets.upload('image', file, {
              filename: file.name,
            })

            results[currentIndex] = {
              _type: 'galleryPhoto',
              _key: createRandomKey(),
              includeInSlideshow: true,
              asset: {
                _type: 'reference',
                _ref: uploadedAsset._id,
              },
            }
          } catch {
            failedNames.push(file.name)
          } finally {
            finishedSoFar += 1
            if (isMountedRef.current) {
              setCompletedCount(finishedSoFar)
            }
          }
        }
      }

      const workerCount = Math.min(UPLOAD_CONCURRENCY, imageFiles.length)
      await Promise.all(Array.from({length: workerCount}, () => runWorker()))

      const uploadedItems = results.filter((item): item is UploadedPhotoItem => item !== null)

      if (uploadedItems.length > 0) {
        onChange([setIfMissing([]), insert(uploadedItems, 'after', [-1])])
      }

      if (!isMountedRef.current) return

      setIsUploading(false)

      if (uploadedItems.length > 0) {
        const skippedNote =
          skippedCount > 0 ? ` (skipped ${skippedCount} non-image file${skippedCount === 1 ? '' : 's'})` : ''
        setStatusMessage(
          `Added ${uploadedItems.length} photo${uploadedItems.length === 1 ? '' : 's'}${skippedNote}.`,
        )
      }

      if (failedNames.length > 0) {
        setErrorMessage(
          `Failed to upload ${failedNames.length} file${failedNames.length === 1 ? '' : 's'}: ${failedNames.slice(0, 3).join(', ')}${failedNames.length > 3 ? '…' : ''}`,
        )
      }
    },
    [isUploading, onChange, readOnly, sanityClient],
  )

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files
    if (files && files.length > 0) {
      void uploadFiles(files)
    }
    // Reset so selecting the same batch again still triggers onChange
    event.target.value = ''
  }

  const handleDrop = (event: DragEvent<HTMLButtonElement>) => {
    event.preventDefault()
    event.stopPropagation()
    setIsDragActive(false)
    if (readOnly || isUploading) return
    if (event.dataTransfer.files && event.dataTransfer.files.length > 0) {
      void uploadFiles(event.dataTransfer.files)
    }
  }

  const handleDragOver = (event: DragEvent<HTMLButtonElement>) => {
    event.preventDefault()
    event.stopPropagation()
    if (!readOnly && !isUploading && !isDragActive) {
      setIsDragActive(true)
    }
  }

  const handleDragLeave = (event: DragEvent<HTMLButtonElement>) => {
    event.preventDefault()
    event.stopPropagation()
    setIsDragActive(false)
  }

  const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        disabled={readOnly || isUploading}
        onChange={handleFileChange}
        style={{display: 'none'}}
      />

      <button
        type="button"
        disabled={readOnly || isUploading}
        onClick={() => fileInputRef.current?.click()}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '8px',
          padding: '10px 14px',
          borderRadius: '4px',
          border: isDragActive
            ? '1px dashed #FFE292'
            : '1px solid rgba(255, 226, 146, 0.55)',
          background: isDragActive
            ? 'rgba(255, 226, 146, 0.22)'
            : 'rgba(255, 226, 146, 0.1)',
          color: 'inherit',
          fontSize: '13px',
          fontWeight: 500,
          lineHeight: 1.2,
          cursor: readOnly || isUploading ? 'not-allowed' : 'pointer',
          opacity: readOnly ? 0.45 : 1,
          transition: 'background 150ms ease, border-color 150ms ease',
        }}
      >
        {isUploading ? (
          <span>
            Uploading {completedCount} / {totalCount} photos…
          </span>
        ) : (
          <span>+ Upload multiple photos</span>
        )}
      </button>

      {isUploading && (
        <div
          style={{
            width: '100%',
            height: '4px',
            borderRadius: '999px',
            background: 'rgba(128, 128, 128, 0.25)',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: `${progressPercent}%`,
              height: '100%',
              background: '#FFE292',
              transition: 'width 150ms ease',
            }}
          />
        </div>
      )}

      {statusMessage && !isUploading && (
        <div
          style={{
            fontSize: '12px',
            opacity: 0.85,
            padding: '6px 10px',
            borderRadius: '4px',
            border: '1px solid rgba(128, 128, 128, 0.28)',
            background: 'rgba(128, 128, 128, 0.08)',
          }}
        >
          {statusMessage}
        </div>
      )}

      {errorMessage && (
        <div
          style={{
            fontSize: '12px',
            color: '#f87171',
            padding: '6px 10px',
            borderRadius: '4px',
            border: '1px solid rgba(239, 68, 68, 0.4)',
            background: 'rgba(239, 68, 68, 0.1)',
          }}
        >
          {errorMessage}
        </div>
      )}
    </>
  )
}

/**
 * Wraps Sanity's default photo array input with a dedicated
 * "Upload Multiple Photos" button (and drop target) so Gaga can select
 * 20–50 images at once in the file picker and upload them in natural filename order.
 */
export function MultiImageUploadInput(props: ArrayOfObjectsInputProps) {
  const {onChange, readOnly, renderDefault} = props

  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: '8px'}}>
      {renderDefault(props)}
      <MultiImageUploadControls onChange={onChange} readOnly={readOnly} />
    </div>
  )
}
