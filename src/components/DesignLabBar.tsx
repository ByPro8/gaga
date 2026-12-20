import { useState } from "react";
import { useLocation } from "react-router-dom";
import { SlidersHorizontal, RotateCcw, X } from "lucide-react";
import { useDesignLab } from "../context/useDesignLab";
import { PROJECTS_DESIGN_OPTIONS } from "../context/designLabTypes";

interface PillOption<T extends string | number> {
  value: T;
  label: string;
}

function LabGroup<T extends string | number>({
  title,
  value,
  options,
  onChange,
}: {
  title: string;
  value: T;
  options: Array<PillOption<T>>;
  onChange: (nextValue: T) => void;
}) {
  return (
    <div className="space-y-1.5">
      <p className="text-[10px] font-demi uppercase tracking-[0.16em] text-gray-400">
        {title}
      </p>
      <div className="flex flex-wrap gap-1">
        {options.map((opt) => {
          const isSelected = value === opt.value;
          return (
            <button
              key={String(opt.value)}
              type="button"
              onClick={() => onChange(opt.value)}
              className={`rounded border px-2 py-1 text-[11px] transition-colors focus:outline-none ${
                isSelected
                  ? "border-gaga bg-gaga1/60 font-demi text-gray-900"
                  : "border-gray-200 bg-white text-gray-500 hover:border-gaga1 hover:text-gray-800"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// Temporary non-intrusive Design Lab pill for comparing layout variants live.
export default function DesignLabBar() {
  const { pathname } = useLocation();
  const { lab, updateLab, resetLab } = useDesignLab();
  const [isOpen, setIsOpen] = useState(false);

  const isAbout = pathname === "/about";
  const isProjects = pathname === "/projects";

  const hasPageControls = isAbout || isProjects;

  if (!hasPageControls) {
    return null;
  }

  const panelContent = isOpen && (
    <div className="mb-2 max-h-[calc(var(--vh-full)*0.72)] w-[290px] overflow-y-auto rounded-xl border border-gray-200 bg-white/95 p-3.5 shadow-sm backdrop-blur-sm sm:w-[325px]">
      <div className="mb-3 flex items-center justify-between border-b border-gray-100 pb-2">
        <span className="text-xs font-demi tracking-wide text-gray-700">
          Design Lab (Temp)
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={resetLab}
            title="Reset all variants"
            className="inline-flex items-center gap-1 rounded border border-gray-200 bg-white px-2 py-0.5 text-[11px] text-gray-500 hover:text-gray-900 focus:outline-none"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            aria-label="Close Design Lab"
            className="inline-flex h-6 w-6 items-center justify-center rounded border-0 bg-transparent text-gray-400 hover:text-gray-900 focus:outline-none"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="space-y-3.5">

        {/* ABOUT PAGE VARIANTS (TAILORED PER SCREEN RANGE) */}
        {isAbout && (
          <>
            <div className="sm:hidden">
              <LabGroup
                title="Mobile About (< 640px)"
                value={lab.aboutMobile}
                onChange={(value) => updateLab({ aboutMobile: value })}
                options={[
                  { value: "side-header", label: "1. Side Header" },
                  { value: "plain-wrap-right", label: "2. Compact Float" },
                  { value: "centered-monograph", label: "3. Centered Mono" },
                ]}
              />
            </div>

            <div className="hidden sm:block lg:hidden">
              <LabGroup
                title="Tablet About (640–1023px)"
                value={lab.aboutTablet}
                onChange={(value) => updateLab({ aboutTablet: value })}
                options={[
                  { value: "portrait-260", label: "1. Float 260px" },
                  { value: "portrait-200", label: "2. Float 200px" },
                  { value: "side-header", label: "3. Side Header" },
                  {
                    value: "centered-monograph",
                    label: "4. Name + Photo Top",
                  },
                  { value: "float-colophon", label: "5. Float + Colophon" },
                ]}
              />
            </div>

            {/* ALL DESKTOP / LAPTOP / BIG SCREENS (1024px+): ALL 7 ABOUT LAYOUTS */}
            <div className="hidden space-y-3 lg:block">
              <LabGroup
                title="Desktop About Layout (1024px+)"
                value={lab.aboutDesktopLayout}
                onChange={(value) => updateLab({ aboutDesktopLayout: value })}
                options={[
                  { value: "plain-2col", label: "1. Plain 2-Col" },
                  { value: "colophon-2col", label: "2. + Colophon" },
                  { value: "tight-wrap", label: "3. Tight Wrap" },
                  { value: "exhibitions-rail", label: "4. 3-Col Exhib" },
                  { value: "editorial-facts", label: "5. Wide Facts" },
                  { value: "centered-balanced", label: "6. Hairline 2-Col" },
                  { value: "facts-below-2col", label: "7. + Facts Below" },
                ]}
              />

              {/* Portrait Width toggle shown on 1440–1899px only (1024–1439 locked 215px, 1900+ locked 270px+) */}
              <div className="hidden xl:block xl2:hidden">
                <LabGroup
                  title="Portrait Width"
                  value={lab.aboutPortraitSize}
                  onChange={(value) => updateLab({ aboutPortraitSize: value })}
                  options={[
                    { value: "270", label: "270px" },
                    { value: "215", label: "215px (Smaller)" },
                  ]}
                />
              </div>
            </div>
          </>
        )}

        {/* PROJECTS PAGE VARIANTS (all screen sizes) */}
        {isProjects && (
          <div className="space-y-3">
            <LabGroup
              title="Projects Filter"
              value={lab.projectsShowAll ? "all" : "selected"}
              onChange={(value) =>
                updateLab({ projectsShowAll: value === "all" })
              }
              options={[
                { value: "selected", label: "Selected" },
                { value: "all", label: "All" },
              ]}
            />

            <LabGroup
              title="Projects Layout (1–17)"
              value={lab.projectsLook}
              onChange={(value) => updateLab({ projectsLook: value })}
              options={PROJECTS_DESIGN_OPTIONS}
            />
          </div>
        )}
      </div>
    </div>
  );

  const toggleButton = (
    <button
      type="button"
      onClick={() => setIsOpen((open) => !open)}
      className="inline-flex items-center gap-1.5 rounded-full border border-gray-900 bg-gray-900 px-3.5 py-1.5 text-xs font-demi text-gaga shadow-sm transition-all hover:bg-black hover:shadow focus:outline-none"
    >
      <SlidersHorizontal className="h-3.5 w-3.5 text-gaga" />
      <span>Lab</span>
    </button>
  );

  return (
    <div className="fixed bottom-3.5 left-3.5 z-50">
      {panelContent}
      {toggleButton}
    </div>
  );
}
