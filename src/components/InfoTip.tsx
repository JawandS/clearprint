"use client";

import { useEffect, useId, useRef, useState } from "react";
import { InfoIcon } from "./Icons";

interface InfoTipProps {
  label: string;
  children: React.ReactNode;
}

export function InfoTip({ label, children }: InfoTipProps) {
  const reactId = useId();
  const safeId = `tip-${reactId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const anchorName = `--anchor-${safeId}`;
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const el = popoverRef.current;
    if (!el) return;
    const onToggle = (event: Event) => {
      const toggleEvent = event as ToggleEvent;
      setOpen(toggleEvent.newState === "open");
    };
    el.addEventListener("toggle", onToggle);
    return () => el.removeEventListener("toggle", onToggle);
  }, []);

  return (
    <span className="infotip-wrap">
      <button
        type="button"
        className="infotip-trigger"
        aria-label={label}
        aria-expanded={open}
        aria-controls={safeId}
        style={{ ["--tip-anchor" as string]: anchorName }}
        {...({
          popovertarget: safeId,
          popovertargetaction: "toggle",
        } as Record<string, string>)}
      >
        <InfoIcon size={14} />
      </button>
      <div
        ref={popoverRef}
        id={safeId}
        role="tooltip"
        className="infotip-popover"
        style={{ ["--tip-anchor" as string]: anchorName }}
        {...({ popover: "auto" } as Record<string, string>)}
      >
        {children}
      </div>
    </span>
  );
}
