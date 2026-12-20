import type { ReactNode } from "react";

export default function PageContainer({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-[var(--vh-full)] w-full max-w-[2560px] min-w-0 flex-col bg-white text-gray-500 lg:flex-row">
      {children}
    </div>
  );
}
