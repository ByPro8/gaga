// Shared top padding, sidebar width, and main content padding classes so Home,
// Slideshow, and ContentContainer always start at the exact same X and Y coordinate.
// Above 2560px (3K / 4K / 5K ultrawide), the entire 2560px gallery frame centers symmetrically
// so photos never stretch past their crisp resolution.
export const DESKTOP_TOP_PADDING =
  "lg:pt-[52px] xl2:pt-[68px] xl25:pt-[96px]";

export const DESKTOP_SIDEBAR_TRACK_WIDTH =
  "lg:w-[270px] lg2:w-[310px] xl:w-[340px] xl2:w-[380px] xl25:w-[440px]";

export const DESKTOP_SIDEBAR_WIDTH =
  "lg:w-[270px] lg:pl-6 lg:pr-2 lg2:w-[310px] xl:w-[340px] xl2:w-[380px] xl25:w-[440px]";

export const MAIN_CONTENT_PADDING =
  "px-5 pt-6 sm:px-8 sm:pt-8 lg:pl-10 lg:pr-14 xl:pl-12 xl:pr-20 xl2:pl-14 xl2:pr-28 xl25:pl-16 xl25:pr-28 lg:pt-[52px] xl2:pt-[68px] xl25:pt-[96px]";

// Perfectly symmetric horizontal padding when the desktop sidebar is collapsed to the left
// Leaves generous breathing room past the top-left yellow "G" button on every desktop width
export const MAIN_CONTENT_PADDING_COLLAPSED =
  "px-5 pt-6 sm:px-8 sm:pt-8 lg:px-24 xl:px-28 xl2:px-36 xl25:px-40 lg:pt-[52px] xl2:pt-[68px] xl25:pt-[96px]";

// Shared desktop page <h1> scale across About, Projects, Stories, and Contact
export const DESKTOP_PAGE_TITLE =
  "mb-8 text-[28px] font-normal leading-tight text-gray-600 xl2:text-[34px] xl25:text-[40px]";
