import {orderRankField, orderRankOrdering} from '@sanity/orderable-document-list'
import {defineArrayMember, defineField, defineType} from 'sanity'
import {
  GalleryDocumentInput,
  GalleryModeInput,
  SectorPhotoModalInput,
  SectorPhotosInput,
  ShowOnSiteToggle,
} from '../components/GalleryModeManager'
import {InlineSectorItem, SectionsArrayInput} from '../components/SectionsArrayInput'

const GALLERY_MODE_OPTIONS = [
  {title: '1. Normal Grid (2, 3, 4, 5, or 6 per row)', value: 'normal'},
  {title: '2. 1 Big Photo + Grid Below (1/2, 1/3, 1/4, 1/5, 1/6)', value: 'hero'},
  {title: '3. Multiple Sectors (Separate Headlines & Photo Uploaders)', value: 'sections'},
]

const NORMAL_COLUMN_OPTIONS = [
  {title: '1', value: 1},
  {title: '2', value: 2},
  {title: '3', value: 3},
  {title: '4', value: 4},
  {title: '5', value: 5},
  {title: '6', value: 6},
]

const HERO_SPLIT_OPTIONS = [
  {title: '1 / 2', value: 2},
  {title: '1 / 3', value: 3},
  {title: '1 / 4', value: 4},
  {title: '1 / 5', value: 5},
  {title: '1 / 6', value: 6},
]

type DocumentRecord = Record<string, unknown> | undefined

// Determines active gallery mode while remaining backward-compatible with older Sanity documents
function resolveDocumentGalleryMode(document: DocumentRecord): 'normal' | 'hero' | 'sections' {
  const mode = document?.galleryMode
  if (mode === 'normal' || mode === 'hero' || mode === 'sections') {
    return mode
  }

  const sections = document?.sections
  const photos = document?.photos
  const hasSections = Array.isArray(sections) && sections.length > 0
  const hasPhotos = Array.isArray(photos) && photos.length > 0
  if (hasSections && !hasPhotos) {
    return 'sections'
  }

  const legacyPreset = document?.layoutPreset
  if (legacyPreset === 'hero-grid' || legacyPreset === 'grid-hero') {
    return 'hero'
  }

  return 'normal'
}

// Shared form template used by BOTH "Photo Albums" and "Photo Stories"
// so they always have the exact same 3 layout modes, 2–6 columns, 1/2–1/6 hero splits,
// and inline multi-sector builder.
export function createGallerySchema(options: {
  schemaName: string
  singularTitle: string
  enableSlideshow?: boolean
}) {
  const enableSlideshow = options.enableSlideshow ?? false

  const photoFields = [
    defineField({
      name: 'includeInSlideshow',
      title: 'Include in Slideshow Page',
      type: 'boolean',
      description:
        'Turn off to exclude this individual photo from the Slideshow when its gallery is enabled.',
      initialValue: true,
    }),
    defineField({
      name: 'altText',
      title: 'Image Description for Google / Accessibility (Optional)',
      type: 'string',
    }),
  ]

  // Reusable photo item definition for top-level Photos
  const photoArrayMember = defineArrayMember({
    name: 'galleryPhoto',
    title: 'Photo',
    type: 'image',
    options: {
      hotspot: true,
    },
    fields: photoFields,
  })

  // Sector photo item keeps exact same schema name ('galleryPhoto') + adds "Move Photo to Sector" when clicked
  const sectorPhotoArrayMember = defineArrayMember({
    name: 'galleryPhoto',
    title: 'Photo',
    type: 'image',
    options: {
      hotspot: true,
    },
    components: {
      input: SectorPhotoModalInput,
    },
    fields: photoFields,
  })

  return defineType({
    name: options.schemaName,
    title: options.singularTitle,
    type: 'document',
    components: {
      input: GalleryDocumentInput,
    },
    fields: [
      // Hidden field managed automatically when Gaga drags items up/down in the list
      orderRankField({type: options.schemaName, newItemPosition: 'before'}),
      defineField({
        name: 'showOnSite',
        title: 'Show on Website',
        type: 'boolean',
        description:
          'Turn off to hide this from the live website (and Slideshow) while keeping all photos and settings safely saved.',
        initialValue: true,
        components: {
          input: ShowOnSiteToggle,
        },
      }),
      defineField({
        name: 'includeInSlideshow',
        title: 'Include in Slideshow',
        type: 'boolean',
        description: enableSlideshow
          ? 'On by default — new Photo Albums automatically appear in Slideshow. Manage albums & individual photos in the Slideshow tab.'
          : 'Off by default for Photo Stories. Turn on here or in the Slideshow tab to include this story in Slideshow.',
        initialValue: enableSlideshow,
      }),
      defineField({
        name: 'title',
        title: 'Title',
        type: 'string',
        description: enableSlideshow
          ? 'Name shown inside the album and in the URL.'
          : 'Name shown under the cover photo, at the top of the story, and in the URL.',
        validation: (Rule) => Rule.required(),
      }),
      defineField({
        name: 'years',
        title: 'Year or Years (Optional)',
        type: 'string',
        description: enableSlideshow
          ? 'Optional year or years for your records (not shown under Photography covers).'
          : 'Shown under the cover photo (for example: 2015–2026 or 2008).',
      }),
      defineField({
        name: 'coverImage',
        title: 'Cover Photo',
        type: 'image',
        description:
          'Main preview image on the overview page. Click the crop icon to pick the focal point.',
        options: {
          hotspot: true,
        },
        validation: (Rule) => Rule.required(),
      }),
      defineField({
        name: 'galleryMode',
        title: 'Gallery Layout Mode',
        type: 'string',
        description:
          'Switch freely anytime — your uploaded photos carry over automatically so nothing gets lost.',
        initialValue: 'normal',
        components: {
          input: GalleryModeInput,
        },
        options: {
          list: GALLERY_MODE_OPTIONS,
          layout: 'radio',
        },
      }),
      defineField({
        name: 'photosPerRow',
        title: 'Photos Per Row',
        type: 'number',
        description: 'Choose how many photos appear side by side on desktop.',
        initialValue: 2,
        options: {
          list: NORMAL_COLUMN_OPTIONS,
          layout: 'radio',
          direction: 'horizontal',
        },
        hidden: ({document}) => resolveDocumentGalleryMode(document) !== 'normal',
      }),
      defineField({
        name: 'heroGridColumns',
        title: '1 Big Photo + Grid Below',
        type: 'number',
        description:
          'First photo is full-width big on top; the rest sit in rows of 2, 3, 4, 5, or 6 below.',
        initialValue: 2,
        options: {
          list: HERO_SPLIT_OPTIONS,
          layout: 'radio',
          direction: 'horizontal',
        },
        hidden: ({document}) => resolveDocumentGalleryMode(document) !== 'hero',
      }),
      defineField({
        name: 'mainDescription',
        title: 'Main Description (Optional)',
        type: 'array',
        description: 'Larger main text describing this series. You can bold or italicize words.',
        of: [
          defineArrayMember({
            type: 'block',
            styles: [{title: 'Normal', value: 'normal'}],
            lists: [],
            marks: {
              decorators: [
                {title: 'Bold', value: 'strong'},
                {title: 'Italic', value: 'em'},
              ],
            },
          }),
        ],
      }),
      defineField({
        name: 'secondaryNote',
        title: 'Exhibition / Secondary Note (Optional)',
        type: 'text',
        rows: 3,
        description:
          'Smaller secondary text (for example: "First exhibited at the Tbilisi State Academy of Arts, 2008...").',
      }),
      defineField({
        name: 'photos',
        title: 'Photos',
        type: 'array',
        description: enableSlideshow
          ? 'Click "+ Upload multiple photos" or drop photos here to upload at once. Drag thumbnails to change order. All album photos appear in Slideshow automatically unless turned off.'
          : 'Click "+ Upload multiple photos" or drop photos here to upload at once. Drag thumbnails to change order.',
        components: {
          input: SectorPhotosInput,
        },
        options: {
          layout: 'grid',
          disableActions: ['addBefore', 'addAfter'],
        },
        hidden: ({document}) => resolveDocumentGalleryMode(document) === 'sections',
        of: [photoArrayMember],
      }),
      defineField({
        name: 'sections',
        title: 'Photo Sectors',
        type: 'array',
        description:
          'Type how many sectors you want — each sector shows its own headline, layout, and photo uploader right here.',
        components: {
          input: SectionsArrayInput,
        },
        hidden: ({document}) => resolveDocumentGalleryMode(document) !== 'sections',
        of: [
          defineArrayMember({
            name: 'gallerySection',
            title: 'Sector',
            type: 'object',
            components: {
              item: InlineSectorItem,
            },
            fields: [
              defineField({
                name: 'sectionTitle',
                title: 'Sector Headline / Title (Optional)',
                type: 'string',
                description:
                  'Subtle headline shown above this sector (e.g. "Curated Chaos: More Yellow" or "Some White").',
              }),
              defineField({
                name: 'sectionDescription',
                title: 'Sector Note (Optional)',
                type: 'text',
                rows: 2,
              }),
              defineField({
                name: 'sectionLayoutType',
                title: 'Sector Layout',
                type: 'string',
                initialValue: 'normal',
                options: {
                  list: [
                    {title: 'Normal Grid (2–6 per row)', value: 'normal'},
                    {title: '1 Big + Grid Below (1/2–1/6)', value: 'hero'},
                  ],
                  layout: 'radio',
                  direction: 'horizontal',
                },
              }),
              defineField({
                name: 'columns',
                title: 'Photos Per Row',
                type: 'number',
                initialValue: 3,
                options: {
                  list: NORMAL_COLUMN_OPTIONS,
                  layout: 'radio',
                  direction: 'horizontal',
                },
                hidden: ({parent}) =>
                  (parent as {sectionLayoutType?: string} | undefined)?.sectionLayoutType === 'hero',
              }),
              defineField({
                name: 'heroColumns',
                title: '1 Big Photo + Grid Below',
                type: 'number',
                initialValue: 2,
                options: {
                  list: HERO_SPLIT_OPTIONS,
                  layout: 'radio',
                  direction: 'horizontal',
                },
                hidden: ({parent}) =>
                  (parent as {sectionLayoutType?: string} | undefined)?.sectionLayoutType !== 'hero',
              }),
              defineField({
                name: 'photos',
                title: 'Sector Photos',
                type: 'array',
                description:
                  'Click ⋯ on any photo to move it to another sector, or click the photo to crop it. Click "+ Upload multiple photos" to add a batch.',
                components: {
                  input: SectorPhotosInput,
                },
                options: {
                  layout: 'grid',
                  disableActions: ['addBefore', 'addAfter'],
                },
                of: [sectorPhotoArrayMember],
              }),
            ],
            preview: {
              select: {
                title: 'sectionTitle',
                sectionLayoutType: 'sectionLayoutType',
                columns: 'columns',
                heroColumns: 'heroColumns',
                photos: 'photos',
              },
              prepare({title, sectionLayoutType, columns, heroColumns, photos}) {
                const count = Array.isArray(photos) ? photos.length : 0
                const layoutLabel =
                  sectionLayoutType === 'hero'
                    ? `1 / ${heroColumns || 2}`
                    : `${columns || 3} per row`
                return {
                  title: title || 'Sector',
                  subtitle: `${count} photo${count === 1 ? '' : 's'} · ${layoutLabel}`,
                }
              },
            },
          }),
        ],
      }),
    ],
    orderings: [
      orderRankOrdering,
      {
        title: 'Title (A–Z)',
        name: 'titleAsc',
        by: [{field: 'title', direction: 'asc'}],
      },
    ],
    preview: {
      select: {
        title: 'title',
        years: 'years',
        showOnSite: 'showOnSite',
        galleryMode: 'galleryMode',
        photos: 'photos',
        sections: 'sections',
        media: 'coverImage',
      },
      prepare({title, years, showOnSite, galleryMode, photos, sections, media}) {
        const directCount = Array.isArray(photos) ? photos.length : 0
        const sectorsList = Array.isArray(sections) ? sections : []
        const sectionPhotoCount = sectorsList.reduce(
          (sum, sec) => sum + (Array.isArray(sec?.photos) ? sec.photos.length : 0),
          0,
        )

        const isSections =
          galleryMode === 'sections' ||
          (!galleryMode && sectorsList.length > 0 && directCount === 0)

        const totalCount = isSections
          ? sectionPhotoCount
          : galleryMode === 'normal' || galleryMode === 'hero'
            ? directCount
            : directCount + sectionPhotoCount

        const parts = [
          showOnSite === false ? 'Hidden' : null,
          years || null,
          isSections ? `${sectorsList.length} sector${sectorsList.length === 1 ? '' : 's'}` : null,
          `${totalCount} photo${totalCount === 1 ? '' : 's'}`,
        ].filter(Boolean)

        return {
          title: title || 'Untitled',
          subtitle: parts.join(' · '),
          media,
        }
      },
    },
  })
}
