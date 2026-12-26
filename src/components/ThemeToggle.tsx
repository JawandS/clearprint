"use client";

import { useEffect, useState } from "react";

type ResolvedScheme = "light" | "dark";

function getSystemScheme(): ResolvedScheme {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function getStoredScheme(): ResolvedScheme | null {
  if (typeof window === "undefined") return null;
  try {
    const value = window.localStorage.getItem("color-scheme");
    return value === "light" || value === "dark" ? value : null;
  } catch {
    return null;
  }
}

function applyColorScheme(stored: ResolvedScheme | null) {
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute("content", stored ?? "light dark");
  }
  if (stored) {
    document.documentElement.setAttribute("data-theme", stored);
  } else {
    document.documentElement.removeAttribute("data-theme");
  }
}

export function ThemeToggle() {
  const [resolved, setResolved] = useState<ResolvedScheme>("light");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const sync = () => {
      const stored = getStoredScheme();
      applyColorScheme(stored);
      setResolved(stored ?? getSystemScheme());
    };

    sync();
    setMounted(true);

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const handleMediaChange = () => {
      const stored = getStoredScheme();
      if (!stored) {
        setResolved(media.matches ? "dark" : "light");
      }
    };
    const handleStorage = (event: StorageEvent) => {
      if (event.key === "color-scheme") {
        sync();
      }
    };

    media.addEventListener("change", handleMediaChange);
    window.addEventListener("storage", handleStorage);
    return () => {
      media.removeEventListener("change", handleMediaChange);
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  const handleToggle = () => {
    const system = getSystemScheme();
    const next: ResolvedScheme = resolved === "dark" ? "light" : "dark";

    try {
      if (next === system) {
        window.localStorage.removeItem("color-scheme");
        applyColorScheme(null);
      } else {
        window.localStorage.setItem("color-scheme", next);
        applyColorScheme(next);
      }
    } catch {
      applyColorScheme(next);
    }

    setResolved(next);
  };

  const label = !mounted
    ? "Switch theme"
    : resolved === "dark"
      ? "Light mode"
      : "Dark mode";

  return (
    <button
      type="button"
      className="btn btn-compact"
      onClick={handleToggle}
      aria-label={
        mounted
          ? `Switch to ${resolved === "dark" ? "light" : "dark"} theme`
          : "Switch color theme"
      }
    >
      {label}
    </button>
  );
}
