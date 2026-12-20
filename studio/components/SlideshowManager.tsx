import {useCallback, useEffect, useState} from 'react'
import {useClient} from 'sanity'

interface RawPhotoEntry {
  _key: string
  includeInSlideshow?: boolean
  imageUrl?: string
}

interface RawGalleryDocument {
  _id: string
  _type: 'album' | 'photoStory'
  title?: string
  years?: string
  showOnSite?: boolean
  includeInSlideshow?: boolean
  galleryMode?: 'normal' | 'hero' | 'sections'
  coverUrl?: string
  photos?: RawPhotoEntry[]
  sections?: Array<{
    _key: string
    sectionTitle?: string
    photos?: RawPhotoEntry[]
  }>
}

interface ManagedPhoto {
  photoKey: string
  sectionKey?: string
  sectionTitle?: string
  imageUrl: string
  included: boolean
}

interface ManagedGallery {
  baseDocumentId: string
  galleryType: 'album' | 'photoStory'
  hasDraft: boolean
  hasPublished: boolean
  title: string
  years?: string
  coverUrl?: string
  hiddenOnSite: boolean
  enabled: boolean
  photos: ManagedPhoto[]
}

// Clean Accordion/Dropdown Slideshow Manager inside Sanity Studio:
// - Photo Albums: ON by default (new albums are automatically included)
// - Photo Stories: OFF by default (can be turned ON anytime)
// - Toggle any whole album/story ON or OFF in 1 click, or expand it to toggle individual photos.
export function SlideshowManager() {
  const sanityClient = useClient({apiVersion: '2025-01-01'})

  const [galleries, setGalleries] = useState<ManagedGallery[]>([])
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({})
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const loadGalleries = useCallback(async () => {
    setIsLoading(true)
    setErrorMessage(null)

    try {
      const query = `
        *[_type in ["album", "photoStory"]] | order(_type asc, orderRank asc) {
          _id,
          _type,
          title,
          years,
          showOnSite,
          includeInSlideshow,
          galleryMode,
          "coverUrl": coverImage.asset->url,
          "photos": coalesce(photos[defined(asset)], [])[] {
            _key,
            includeInSlideshow,
            "imageUrl": asset->url
          },
          "sections": coalesce(sections, [])[] {
            _key,
            sectionTitle,
            "photos": coalesce(photos[defined(asset)], [])[] {
              _key,
              includeInSlideshow,
              "imageUrl": asset->url
            }
          }
        }
      `

      const rawDocs = await sanityClient.fetch<RawGalleryDocument[]>(query)

      // Deduplicate draft & published copies while remembering which IDs to patch
      const docsByBaseId = new Map<
        string,
        {draft?: RawGalleryDocument; published?: RawGalleryDocument}
      >()

      for (const doc of rawDocs) {
        const isDraft = doc._id.startsWith('drafts.')
        const baseId = doc._id.replace(/^drafts\./, '')
        const entry = docsByBaseId.get(baseId) || {}
        if (isDraft) entry.draft = doc
        else entry.published = doc
        docsByBaseId.set(baseId, entry)
      }

      const list: ManagedGallery[] = []

      for (const [baseId, pair] of docsByBaseId.entries()) {
        const activeDoc = pair.draft || pair.published
        if (!activeDoc) continue

        const seenPhotoKeys = new Set<string>()
        const collectedPhotos: ManagedPhoto[] = []

        const appendList = (
          items: RawPhotoEntry[] | undefined,
          sectionKey?: string,
          sectionTitle?: string,
        ) => {
          for (const photo of items || []) {
            if (!photo.imageUrl || seenPhotoKeys.has(photo._key)) continue
            seenPhotoKeys.add(photo._key)
            collectedPhotos.push({
              photoKey: photo._key,
              sectionKey,
              sectionTitle,
              imageUrl: photo.imageUrl,
              included: photo.includeInSlideshow !== false,
            })
          }
        }

        if (activeDoc.galleryMode === 'sections') {
          for (const section of activeDoc.sections || []) {
            appendList(section.photos, section._key, section.sectionTitle)
          }
        } else if (activeDoc.galleryMode === 'normal' || activeDoc.galleryMode === 'hero') {
          appendList(activeDoc.photos)
        } else {
          for (const section of activeDoc.sections || []) {
            appendList(section.photos, section._key, section.sectionTitle)
          }
          appendList(activeDoc.photos)
        }

        const defaultEnabled = activeDoc._type === 'album'
        const rawEnabled =
          activeDoc.includeInSlideshow === undefined
            ? defaultEnabled
            : Boolean(activeDoc.includeInSlideshow)

        // When a gallery is OFF, every photo inside it is effectively OFF so visuals never contradict the switch.
        const syncedPhotos = collectedPhotos.map((photo) => ({
          ...photo,
          included: rawEnabled ? photo.included : false,
        }))

        const enabled =
          rawEnabled && (syncedPhotos.length === 0 || syncedPhotos.some((photo) => photo.included))

        list.push({
          baseDocumentId: baseId,
          galleryType: activeDoc._type,
          hasDraft: Boolean(pair.draft),
          hasPublished: Boolean(pair.published),
          title: activeDoc.title || 'Untitled',
          years: activeDoc.years,
          coverUrl: activeDoc.coverUrl || syncedPhotos[0]?.imageUrl,
          hiddenOnSite: activeDoc.showOnSite === false,
          enabled,
          photos: syncedPhotos,
        })
      }

      setGalleries(list)
    } catch (error) {
      console.error('Failed to load slideshow galleries:', error)
      setErrorMessage('Could not load galleries. Click Refresh to try again.')
    } finally {
      setIsLoading(false)
    }
  }, [sanityClient])

  useEffect(() => {
    loadGalleries()
  }, [loadGalleries])

  const patchTargetIds = (gallery: ManagedGallery): string[] => {
    const ids: string[] = []
    if (gallery.hasPublished) ids.push(gallery.baseDocumentId)
    if (gallery.hasDraft) ids.push(`drafts.${gallery.baseDocumentId}`)
    return ids
  }

  const getPhotoFieldPath = (photo: ManagedPhoto) =>
    photo.sectionKey
      ? `sections[_key=="${photo.sectionKey}"].photos[_key=="${photo.photoKey}"].includeInSlideshow`
      : `photos[_key=="${photo.photoKey}"].includeInSlideshow`

  // Set a whole album/story AND all of its photos ON or OFF together
  const setAllPhotosInGallery = async (
    gallery: ManagedGallery,
    nextIncluded: boolean,
    busyPrefix: 'gallery' | 'all' = 'all',
  ) => {
    setBusyKey(`${busyPrefix}-${gallery.baseDocumentId}`)
    setErrorMessage(null)

    try {
      const patchObject: Record<string, boolean> = {
        includeInSlideshow: nextIncluded,
      }

      for (const photo of gallery.photos) {
        patchObject[getPhotoFieldPath(photo)] = nextIncluded
      }

      const ids = patchTargetIds(gallery)
      await Promise.all(ids.map((docId) => sanityClient.patch(docId).set(patchObject).commit()))

      setGalleries((prev) =>
        prev.map((item) => {
          if (item.baseDocumentId !== gallery.baseDocumentId) return item
          return {
            ...item,
            enabled: nextIncluded,
            photos: item.photos.map((p) => ({...p, included: nextIncluded})),
          }
        }),
      )
    } catch (error) {
      console.error('Failed to update gallery photos:', error)
      setErrorMessage('Could not update that gallery. Please try again.')
    } finally {
      setBusyKey(null)
    }
  }

  // Turn a whole album or photo story ON / OFF (automatically turns all its photos ON / OFF too)
  const toggleGalleryEnabled = async (gallery: ManagedGallery) => {
    await setAllPhotosInGallery(gallery, !gallery.enabled, 'gallery')
  }

  // Turn a single photo ON or OFF inside its album/story and keep the gallery switch naturally in sync:
  // - Turning ON any photo in an OFF gallery automatically turns the gallery ON (leaving other photos OFF)
  // - Turning OFF the last remaining ON photo automatically turns the gallery OFF
  const togglePhotoIncluded = async (gallery: ManagedGallery, photo: ManagedPhoto) => {
    const nextIncluded = !photo.included
    const key = `photo-${gallery.baseDocumentId}-${photo.photoKey}`
    setBusyKey(key)
    setErrorMessage(null)

    try {
      const nextPhotos = gallery.photos.map((p) =>
        p.photoKey === photo.photoKey ? {...p, included: nextIncluded} : p,
      )
      const nextGalleryEnabled = nextPhotos.some((p) => p.included)

      const patchObject: Record<string, boolean> = {
        [getPhotoFieldPath(photo)]: nextIncluded,
        includeInSlideshow: nextGalleryEnabled,
      }

      // If this gallery was OFF and the user just turned 1 photo ON, explicitly mark all other
      // photos as false in Sanity too so untouched defaults don't leak into the live slideshow.
      if (!gallery.enabled && nextIncluded) {
        for (const other of gallery.photos) {
          if (other.photoKey !== photo.photoKey) {
            patchObject[getPhotoFieldPath(other)] = false
          }
        }
      }

      const ids = patchTargetIds(gallery)
      await Promise.all(ids.map((docId) => sanityClient.patch(docId).set(patchObject).commit()))

      setGalleries((prev) =>
        prev.map((item) => {
          if (item.baseDocumentId !== gallery.baseDocumentId) return item
          return {
            ...item,
            enabled: nextGalleryEnabled,
            photos: nextPhotos,
          }
        }),
      )
    } catch (error) {
      console.error('Failed to toggle photo in slideshow:', error)
      setErrorMessage('Could not update that photo. Please try again.')
    } finally {
      setBusyKey(null)
    }
  }

  const toggleExpand = (baseId: string) => {
    setExpandedIds((prev) => ({...prev, [baseId]: !prev[baseId]}))
  }

  const albums = galleries.filter((g) => g.galleryType === 'album')
  const stories = galleries.filter((g) => g.galleryType === 'photoStory')

  const totalLivePhotos = galleries.reduce(
    (sum, g) =>
      sum + (!g.hiddenOnSite && g.enabled ? g.photos.filter((p) => p.included).length : 0),
    0,
  )
  const totalEnabledGalleries = galleries.filter((g) => !g.hiddenOnSite && g.enabled).length

  const renderGallerySection = (
    heading: string,
    subtitle: string,
    items: ManagedGallery[],
  ) => (
    <section style={{marginBottom: '28px'}}>
      <div style={{marginBottom: '12px'}}>
        <h3 style={{margin: 0, fontSize: '15px', fontWeight: 600}}>{heading}</h3>
        <p style={{margin: '3px 0 0', fontSize: '12.5px', opacity: 0.65}}>{subtitle}</p>
      </div>

      {items.length === 0 ? (
        <div
          style={{
            padding: '18px',
            borderRadius: '8px',
            border: '1px dashed rgba(128,128,128,0.35)',
            fontSize: '13px',
            opacity: 0.65,
          }}
        >
          None published yet.
        </div>
      ) : (
        <div style={{display: 'flex', flexDirection: 'column', gap: '10px'}}>
          {items.map((gallery) => {
            const isExpanded = Boolean(expandedIds[gallery.baseDocumentId])
            const includedCount = gallery.photos.filter((p) => p.included).length
            const totalCount = gallery.photos.length
            const isGalleryBusy =
              busyKey === `gallery-${gallery.baseDocumentId}` ||
              busyKey === `all-${gallery.baseDocumentId}`

            return (
              <div
                key={gallery.baseDocumentId}
                style={{
                  borderRadius: '10px',
                  border: gallery.enabled
                    ? '1px solid rgba(255, 202, 34, 0.5)'
                    : '1px solid rgba(128,128,128,0.28)',
                  overflow: 'hidden',
                  background: gallery.enabled
                    ? 'rgba(255, 226, 146, 0.05)'
                    : 'rgba(128,128,128,0.03)',
                }}
              >
                {/* Accordion Header Row */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    padding: '10px 14px',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => toggleExpand(gallery.baseDocumentId)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                      flex: 1,
                      minWidth: 0,
                      border: 'none',
                      background: 'transparent',
                      color: 'inherit',
                      textAlign: 'left',
                      cursor: 'pointer',
                      padding: 0,
                    }}
                  >
                    <span
                      style={{
                        fontSize: '12px',
                        opacity: 0.65,
                        width: '14px',
                        flexShrink: 0,
                      }}
                    >
                      {isExpanded ? '▾' : '▸'}
                    </span>

                    {gallery.coverUrl ? (
                      <img
                        src={`${gallery.coverUrl}?w=100&h=100&fit=crop&auto=format`}
                        alt={gallery.title}
                        style={{
                          width: '40px',
                          height: '40px',
                          borderRadius: '5px',
                          objectFit: 'cover',
                          flexShrink: 0,
                          opacity: gallery.enabled ? 1 : 0.45,
                        }}
                      />
                    ) : (
                      <div
                        style={{
                          width: '40px',
                          height: '40px',
                          borderRadius: '5px',
                          background: 'rgba(128,128,128,0.15)',
                          flexShrink: 0,
                        }}
                      />
                    )}

                    <div style={{minWidth: 0}}>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          minWidth: 0,
                        }}
                      >
                        <span
                          style={{
                            fontSize: '14px',
                            fontWeight: 600,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {gallery.title}
                        </span>
                        {gallery.hiddenOnSite && (
                          <span
                            style={{
                              fontSize: '10.5px',
                              fontWeight: 600,
                              padding: '2px 7px',
                              borderRadius: '999px',
                              border: '1px solid rgba(128,128,128,0.4)',
                              opacity: 0.75,
                              flexShrink: 0,
                            }}
                          >
                            Hidden on site
                          </span>
                        )}
                      </div>
                      <div style={{fontSize: '12px', opacity: 0.65, marginTop: '2px'}}>
                        {gallery.enabled
                          ? `${includedCount} of ${totalCount} photos in slideshow`
                          : `Off · ${totalCount} photos`}
                        {' · '}
                        <span style={{textDecoration: 'underline'}}>
                          {isExpanded ? 'Hide photos' : 'Select photos'}
                        </span>
                      </div>
                    </div>
                  </button>

                  {/* Whole-Album ON / OFF Toggle */}
                  <button
                    type="button"
                    onClick={() => toggleGalleryEnabled(gallery)}
                    disabled={isGalleryBusy}
                    style={{
                      padding: '6px 14px',
                      borderRadius: '999px',
                      border: gallery.enabled
                        ? '1px solid #FFCA22'
                        : '1px solid rgba(128,128,128,0.4)',
                      background: gallery.enabled ? 'rgba(255, 202, 34, 0.24)' : 'transparent',
                      color: 'inherit',
                      fontSize: '12.5px',
                      fontWeight: 600,
                      cursor: isGalleryBusy ? 'wait' : 'pointer',
                      flexShrink: 0,
                    }}
                  >
                    {isGalleryBusy ? 'Saving...' : gallery.enabled ? 'ON' : 'OFF'}
                  </button>
                </div>

                {/* Expanded Dropdown Photo Grid */}
                {isExpanded && (
                  <div
                    style={{
                      borderTop: '1px solid rgba(128,128,128,0.2)',
                      padding: '14px',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: '12px',
                        gap: '8px',
                        flexWrap: 'wrap',
                      }}
                    >
                      <span style={{fontSize: '12px', opacity: 0.7}}>
                        Click any photo to turn it ON or OFF (turning any photo ON enables this
                        gallery automatically):
                      </span>
                      <div style={{display: 'flex', gap: '8px'}}>
                        <button
                          type="button"
                          onClick={() => setAllPhotosInGallery(gallery, true)}
                          disabled={isGalleryBusy}
                          style={{
                            padding: '4px 10px',
                            borderRadius: '5px',
                            border: '1px solid rgba(128,128,128,0.35)',
                            background: 'transparent',
                            color: 'inherit',
                            fontSize: '12px',
                            cursor: 'pointer',
                          }}
                        >
                          Select All
                        </button>
                        <button
                          type="button"
                          onClick={() => setAllPhotosInGallery(gallery, false)}
                          disabled={isGalleryBusy}
                          style={{
                            padding: '4px 10px',
                            borderRadius: '5px',
                            border: '1px solid rgba(128,128,128,0.35)',
                            background: 'transparent',
                            color: 'inherit',
                            fontSize: '12px',
                            cursor: 'pointer',
                          }}
                        >
                          Deselect All
                        </button>
                      </div>
                    </div>

                    {gallery.photos.length === 0 ? (
                      <p style={{margin: 0, fontSize: '13px', opacity: 0.6}}>
                        No photos uploaded in this gallery yet.
                      </p>
                    ) : (
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fill, minmax(112px, 1fr))',
                          gap: '10px',
                        }}
                      >
                        {gallery.photos.map((photo, idx) => {
                          const isPhotoBusy =
                            busyKey === `photo-${gallery.baseDocumentId}-${photo.photoKey}`
                          return (
                            <button
                              key={photo.photoKey}
                              type="button"
                              onClick={() => togglePhotoIncluded(gallery, photo)}
                              disabled={isPhotoBusy}
                              title={
                                photo.included
                                  ? 'Click to hide from Slideshow'
                                  : 'Click to include in Slideshow'
                              }
                              style={{
                                position: 'relative',
                                padding: 0,
                                borderRadius: '6px',
                                overflow: 'hidden',
                                border: photo.included
                                  ? '2px solid #FFCA22'
                                  : '1px solid rgba(128,128,128,0.3)',
                                background: 'rgba(128,128,128,0.08)',
                                cursor: isPhotoBusy ? 'wait' : 'pointer',
                                textAlign: 'left',
                                color: 'inherit',
                              }}
                            >
                              <img
                                src={`${photo.imageUrl}?w=260&h=190&fit=crop&auto=format`}
                                alt={`${gallery.title} #${idx + 1}`}
                                style={{
                                  display: 'block',
                                  width: '100%',
                                  height: '86px',
                                  objectFit: 'cover',
                                  opacity: photo.included ? 1 : 0.3,
                                  transition: 'opacity 150ms ease',
                                }}
                              />
                              <div
                                style={{
                                  padding: '4px 6px',
                                  fontSize: '11px',
                                  fontWeight: 600,
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  alignItems: 'center',
                                }}
                              >
                                <span style={{opacity: 0.7}}>#{idx + 1}</span>
                                <span style={{opacity: photo.included ? 1 : 0.55}}>
                                  {isPhotoBusy ? '...' : photo.included ? '✓ ON' : 'OFF'}
                                </span>
                              </div>
                            </button>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </section>
  )

  return (
    <div style={{padding: '24px', maxWidth: '1100px', fontFamily: 'sans-serif'}}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '24px',
          gap: '12px',
          flexWrap: 'wrap',
        }}
      >
        <div>
          <h2 style={{margin: 0, fontSize: '20px', fontWeight: 600}}>
            Slideshow Manager ({totalLivePhotos} active photos · {totalEnabledGalleries}{' '}
            {totalEnabledGalleries === 1 ? 'gallery' : 'galleries'})
          </h2>
          <p style={{margin: '6px 0 0', opacity: 0.7, fontSize: '13.5px'}}>
            Turn whole albums or stories ON/OFF, or click any row to open its photos and pick
            individual images. Hiding a photo here never deletes it from its album.
          </p>
        </div>

        <button
          type="button"
          onClick={loadGalleries}
          disabled={isLoading}
          style={{
            padding: '8px 14px',
            borderRadius: '6px',
            border: '1px solid rgba(128,128,128,0.4)',
            background: 'transparent',
            color: 'inherit',
            cursor: 'pointer',
            fontSize: '13.5px',
          }}
        >
          {isLoading ? 'Loading...' : 'Refresh'}
        </button>
      </div>

      {errorMessage && (
        <div
          style={{
            padding: '12px 16px',
            marginBottom: '16px',
            borderRadius: '6px',
            background: 'rgba(220, 38, 38, 0.15)',
            border: '1px solid rgba(220, 38, 38, 0.4)',
            fontSize: '13.5px',
          }}
        >
          {errorMessage}
        </div>
      )}

      {isLoading ? (
        <p style={{opacity: 0.7}}>Loading galleries...</p>
      ) : (
        <>
          {renderGallerySection(
            `Photo Albums (${albums.length})`,
            'Included automatically — every new Photo Album Gaga creates starts ON.',
            albums,
          )}
          {renderGallerySection(
            `Photo Stories (${stories.length})`,
            'Off by default — toggle any Photo Story ON whenever you want its photos in Slideshow.',
            stories,
          )}
        </>
      )}
    </div>
  )
}
