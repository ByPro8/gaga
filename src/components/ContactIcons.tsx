import type { ReactNode } from "react";
import { useSiteSettings } from "../context/SiteSettingsContext";

interface ContactIconsProps {
  className?: string;
  iconClassName?: string;
  align?: "left" | "center" | "right";
}

const ALIGN_CLASSES = {
  left: "justify-start",
  center: "justify-center",
  right: "justify-end",
} as const;

function LinkedInIcon({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M4.98 3.5C4.98 4.88 3.87 6 2.5 6S0 4.88 0 3.5 1.12 1 2.5 1s2.48 1.12 2.48 2.5ZM.4 8.2h4.2V22H.4V8.2Zm7.4 0h4v1.88h.06c.56-1.05 1.92-2.16 3.95-2.16 4.22 0 5 2.78 5 6.4V22h-4.2v-6.77c0-1.62-.03-3.7-2.25-3.7-2.25 0-2.6 1.76-2.6 3.58V22H7.8V8.2Z" />
    </svg>
  );
}

function InstagramIcon({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <rect x="2.5" y="2.5" width="19" height="19" rx="5.2" />
      <circle cx="12" cy="12" r="4.2" />
      <circle cx="17.4" cy="6.6" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

function VimeoIcon({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M22.8 7.6c-.1 2.2-1.6 5.2-4.6 9-3.1 4-5.7 6-7.8 6-1.3 0-2.4-1.2-3.3-3.6-.6-2.2-1.2-4.4-1.8-6.6-.7-2.4-1.4-3.6-2.2-3.6-.2 0-.8.4-1.7 1L.3 8.5c1-.9 2-1.8 3-2.7 1.4-1.2 2.4-1.8 3.2-1.9 1.7-.2 2.8 1 3.2 3.5.4 2.7.7 4.4.9 5.1.5 2.3 1.1 3.4 1.7 3.4.5 0 1.2-.7 2.1-2.2.9-1.5 1.4-2.6 1.5-3.4.1-1.3-.4-1.9-1.5-1.9-.5 0-1.1.1-1.7.4 1.1-3.6 3.2-5.3 6.3-5.2 2.4.1 3.9 1.6 3.8 4Z" />
    </svg>
  );
}

export default function ContactIcons({
  className = "",
  iconClassName = "",
  align = "center",
}: ContactIconsProps) {
  const { settings } = useSiteSettings();

  // Strictly driven by Sanity Site Settings (empty in Sanity = hidden on site)
  const platforms: Array<{
    name: string;
    url: string;
    renderIcon: (cls: string) => ReactNode;
  }> = [
    {
      name: "LinkedIn",
      url: settings?.linkedinUrl?.trim() || "",
      renderIcon: (cls: string) => <LinkedInIcon className={cls} />,
    },
    {
      name: "Instagram",
      url: settings?.instagramUrl?.trim() || "",
      renderIcon: (cls: string) => <InstagramIcon className={cls} />,
    },
    {
      name: "Vimeo",
      url: settings?.vimeoUrl?.trim() || "",
      renderIcon: (cls: string) => <VimeoIcon className={cls} />,
    },
  ].filter((item) => Boolean(item.url));

  if (platforms.length === 0) {
    return null;
  }

  const sizeClass = `h-[17px] w-[17px] xl2:h-[19px] xl2:w-[19px] xl25:h-[22px] xl25:w-[22px] xxl:h-[28px] xxl:w-[28px] ${iconClassName}`;

  return (
    <div
      className={`flex items-center gap-3.5 ${ALIGN_CLASSES[align]} ${className}`}
    >
      {platforms.map((social) => (
        <a
          key={social.name}
          href={social.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={social.name}
          className="inline-flex text-gray-400 transition-colors duration-200 hover:text-gray-900"
        >
          {social.renderIcon(sizeClass)}
        </a>
      ))}
    </div>
  );
}
