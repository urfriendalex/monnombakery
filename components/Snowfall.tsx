"use client";

import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

import { ui, type Locale } from "@/lib/i18n";
import { createSnowfall, type SnowfallConfig } from "@/lib/snowfall";
import type { SnowfallSettings } from "@/types/menu";

/** Remembers a visitor's own choice across visits, on their device only. */
const STORAGE_KEY = "monnom:snowfall";
const CHANGE_EVENT = "monnom:snowfall-change";

const DEFAULTS = {
  density: 160,
  maxSize: 10,
  speed: 100,
  wind: 100,
  // Reads as snow on this cream page; pure white would be invisible.
  color: "#8ca5c0",
} as const;

/** Only consulted when localStorage has no answer, e.g. because it is blocked. */
let memoryPreference: boolean | null = null;

function readPreference() {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);

    if (stored === "on" || stored === "off") {
      return stored === "on";
    }
  } catch {
    // Blocked storage: fall through to this page load's own choice.
  }

  return memoryPreference;
}

function writePreference(isPlaying: boolean) {
  memoryPreference = isPlaying;

  try {
    window.localStorage.setItem(STORAGE_KEY, isPlaying ? "on" : "off");
  } catch {
    // Not being able to remember the choice is not worth failing over.
  }

  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Whether the snow plays is external state — a stored visitor choice, falling
 * back to the Sanity default and the visitor's reduced-motion setting — so it
 * is read through a store rather than copied into state inside an effect.
 */
function subscribe(onChange: () => void) {
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");

  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  motion.addEventListener("change", onChange);

  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
    motion.removeEventListener("change", onChange);
  };
}

function toConfig(settings: SnowfallSettings): SnowfallConfig {
  return {
    density: settings.density ?? DEFAULTS.density,
    maxSize: settings.maxSize ?? DEFAULTS.maxSize,
    color: settings.color?.trim() || DEFAULTS.color,
    speed: (settings.speed ?? DEFAULTS.speed) / 100,
    wind: (settings.wind ?? DEFAULTS.wind) / 100,
  };
}

export function Snowfall({
  settings,
  locale,
}: {
  settings: SnowfallSettings;
  locale: Locale;
}) {
  const copy = ui[locale];
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const autoPlay = settings.autoPlay ?? true;
  const showToggle = settings.showToggle ?? true;

  const getSnapshot = useCallback(
    () => readPreference() ?? (autoPlay && !prefersReducedMotion()),
    [autoPlay],
  );
  // Nothing falls until the client has hydrated and read the preference.
  const isPlaying = useSyncExternalStore(subscribe, getSnapshot, () => false);

  const { density, maxSize, color, speed, wind } = toConfig(settings);

  useEffect(() => {
    const canvas = canvasRef.current;

    if (!isPlaying || !canvas) {
      return;
    }

    const snowfall = createSnowfall(canvas, { density, maxSize, color, speed, wind });

    snowfall.start();

    // A hidden tab keeps requesting frames it never paints. Pause rather than
    // stop, so coming back resumes the same snow instead of re-seeding it.
    const handleVisibility = () => {
      if (document.hidden) {
        snowfall.pause();
      } else {
        snowfall.resume();
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      snowfall.stop();
    };
  }, [isPlaying, density, maxSize, color, speed, wind]);

  return (
    <>
      {showToggle ? (
        <button
          className="snow-toggle"
          type="button"
          aria-pressed={isPlaying}
          aria-label={copy.snowToggleLabel}
          title={copy.snowToggleLabel}
          onClick={() => writePreference(!isPlaying)}
        >
          <svg
            aria-hidden="true"
            focusable="false"
            width="14"
            height="14"
            viewBox="0 0 14 14"
            fill="none"
          >
            <path
              d="M7 0.5V13.5M1.371 3.75L12.629 10.25M1.371 10.25L12.629 3.75M5.25 1.5L7 3L8.75 1.5M5.25 12.5L7 11L8.75 12.5M1.75 5.75L2 3.75L4 3.5M12.25 8.25L12 10.25L10 10.5M1.75 8.25L2 10.25L4 10.5M12.25 5.75L12 3.75L10 3.5"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      ) : null}
      {/*
        The canvas lives on <body>: .landing-intro has a clip-path, which makes
        it the containing block for fixed children and would crop the snow to
        that one section.
      */}
      {isPlaying
        ? createPortal(
            <canvas className="snowfall-canvas" aria-hidden="true" ref={canvasRef} />,
            document.body,
          )
        : null}
    </>
  );
}
