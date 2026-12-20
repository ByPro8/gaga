import {defineArrayMember, defineField, defineType} from 'sanity'

// Single settings document for the whole website:
// Home page, About page, Contact text, Social links, Browser Tab, and Page Grid layouts.
export const siteSettings = defineType({
  name: 'siteSettings',
  title: 'Site Settings',
  type: 'document',
  groups: [
    {name: 'home', title: 'Home & Social Links', default: true},
    {name: 'about', title: 'About Page'},
    {name: 'projects', title: 'Projects & Clients'},
    {name: 'contact', title: 'Contact Page'},
    {name: 'layouts', title: 'Page Grids & SEO'},
  ],
  fieldsets: [
    {
      name: 'videographyGrid',
      title: 'Videography Page: Videos Per Row (PC Screens)',
      description:
        'Phones & tablets always show 2 per row; small laptops (1024–1279px) always show 3 per row. Choose how many videos appear per row on larger screens:',
      options: {collapsible: false},
    },
  ],
  fields: [
    // --- TAB 1: HOME & SOCIAL LINKS ---
    defineField({
      name: 'homeWallpaper',
      title: 'Home Page Wallpaper Photo',
      type: 'image',
      group: 'home',
      description:
        'Upload one high-resolution photo. Our website automatically loads a fast smaller size on small screens and crisp high quality on big screens (2560px+).',
      options: {
        hotspot: true,
      },
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: 'instagramUrl',
      title: 'Instagram Link',
      type: 'url',
      group: 'home',
      initialValue: 'https://www.instagram.com/gagalens',
    }),
    defineField({
      name: 'vimeoUrl',
      title: 'Vimeo Link',
      type: 'url',
      group: 'home',
      initialValue: 'https://vimeo.com/gagalens',
    }),
    defineField({
      name: 'linkedinUrl',
      title: 'LinkedIn Link',
      type: 'url',
      group: 'home',
      initialValue: 'https://www.linkedin.com/in/gagalens/',
    }),

    // --- TAB 2: ABOUT PAGE ---
    defineField({
      name: 'profilePhoto',
      title: 'Gaga’s Profile Photo',
      type: 'image',
      group: 'about',
      description: 'Automatically optimized into a fast WebP photo.',
      options: {
        hotspot: true,
      },
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: 'aboutBio',
      title: 'About Text',
      type: 'array',
      group: 'about',
      description: 'Use the B button to bold/highlight any words you want.',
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

    // --- TAB 3: PROJECTS & CLIENTS ---
    defineField({
      name: 'clientLogos',
      title: 'Selected Client Logos (Projects Page)',
      type: 'array',
      group: 'projects',
      description:
        'Upload transparent PNG or SVG logos of organizations Gaga worked with. Drag to reorder.',
      of: [
        defineArrayMember({
          type: 'object',
          name: 'clientLogoItem',
          title: 'Client Logo',
          fields: [
            defineField({
              name: 'name',
              title: 'Company / Organization Name',
              type: 'string',
              validation: (Rule) => Rule.required(),
            }),
            defineField({
              name: 'logo',
              title: 'Logo File (Transparent PNG or SVG)',
              type: 'image',
              validation: (Rule) => Rule.required(),
            }),
          ],
          preview: {
            select: {
              title: 'name',
              media: 'logo',
            },
          },
        }),
      ],
    }),

    // --- TAB 4: CONTACT PAGE ---
    defineField({
      name: 'contactIntroText',
      title: 'Text Encouraging Visitors to Get in Touch',
      type: 'text',
      rows: 4,
      group: 'contact',
      description: 'Shown above the contact form.',
    }),
    defineField({
      name: 'contactEmail',
      title: 'Public Contact Email (Optional)',
      type: 'string',
      group: 'contact',
    }),

    // --- TAB 5: PAGE GRIDS & SEO ---
    defineField({
      name: 'photoStoriesIntro',
      title: 'Photo Stories Page: Intro Text',
      type: 'text',
      rows: 5,
      group: 'layouts',
      initialValue:
        "Most of these series were never planned. Something just happened, or I simply had my street camera with me. I usually share them on Instagram first.\n\nEach series has a short text about what was going on at the time. Honestly, I write these texts mostly for myself, so that one day, when I'm old and looking back, I can easily remember what happened and when.",
      description:
        'Short intro shown at the top of the Photo Stories page. Leave empty to hide.',
    }),
    defineField({
      name: 'videosPerRowLaptop',
      title: 'Standard Laptop (1280px – 1899px)',
      type: 'number',
      group: 'layouts',
      fieldset: 'videographyGrid',
      initialValue: 3,
      options: {
        list: [
          {title: '2', value: 2},
          {title: '3', value: 3},
          {title: '4', value: 4},
          {title: '5', value: 5},
        ],
        layout: 'radio',
        direction: 'horizontal',
      },
    }),
    defineField({
      name: 'videosPerRowDesktop',
      title: 'Full HD Desktop (1900px – 2559px)',
      type: 'number',
      group: 'layouts',
      fieldset: 'videographyGrid',
      initialValue: 4,
      options: {
        list: [
          {title: '2', value: 2},
          {title: '3', value: 3},
          {title: '4', value: 4},
          {title: '5', value: 5},
          {title: '6', value: 6},
        ],
        layout: 'radio',
        direction: 'horizontal',
      },
    }),
    defineField({
      name: 'videosPerRowUltrawide',
      title: 'Ultrawide / 4K (2560px+)',
      type: 'number',
      group: 'layouts',
      fieldset: 'videographyGrid',
      initialValue: 5,
      options: {
        list: [
          {title: '3', value: 3},
          {title: '4', value: 4},
          {title: '5', value: 5},
          {title: '6', value: 6},
        ],
        layout: 'radio',
        direction: 'horizontal',
      },
    }),
    defineField({
      name: 'shareDescription',
      title: 'Website Description (Google & Social Link Previews)',
      type: 'text',
      rows: 3,
      group: 'layouts',
    }),
    defineField({
      name: 'sharePreviewImage',
      title: 'Link Preview Image (WhatsApp / Facebook / Instagram)',
      type: 'image',
      group: 'layouts',
    }),
  ],
  preview: {
    prepare() {
      return {
        title: 'Site Settings',
      }
    },
  },
})
