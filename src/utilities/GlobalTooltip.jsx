import { useEffect, useRef, useState } from "react";

const TOOLTIP_MARGIN = 10;
const TOOLTIP_OFFSET = 9;
const SHOW_DELAY_MS = 120;

const readTooltipText = (el) => {
  if (!el || typeof el.getAttribute !== "function") return "";
  if (el.tagName && el.tagName.toLowerCase() === "title") return "";
  const fresh = el.getAttribute("title");
  if (fresh && fresh.trim()) {
    el.setAttribute("data-tooltip-text", fresh.trim());
    el.removeAttribute("title");
    return fresh.trim();
  }
  const cached = el.getAttribute("data-tooltip-text");
  return cached ? cached.trim() : "";
};

const findTooltipTarget = (node) => {
  let el = node;
  while (el && el !== document.documentElement) {
    if (el.nodeType === 1) {
      // Skip collapsed sidebar items that already render their own .adm-floating-tooltip
      if (el.matches?.(".adm-sidebar.is-collapsed .adm-side-item")) {
        return null;
      }
      if (
        (el.hasAttribute("title") && el.getAttribute("title")?.trim()) ||
        (el.hasAttribute("data-tooltip-text") && el.getAttribute("data-tooltip-text")?.trim()) ||
        (el.hasAttribute("data-tooltip") && el.getAttribute("data-tooltip")?.trim())
      ) {
        if (el.tagName?.toLowerCase() === "title") return null;
        return el;
      }
    }
    el = el.parentElement;
  }
  return null;
};

/**
 * GlobalTooltip — Replaces native browser title="..." popups across the entire app
 * with a sleek dark rounded floating tooltip matching the sidebar design.
 */
export default function GlobalTooltip() {
  const [tip, setTip] = useState(null); // { text, x, y, placement, arrowX }
  const timerRef = useRef(null);
  const activeElRef = useRef(null);
  const tooltipElRef = useRef(null);

  useEffect(() => {
    const clearScheduled = () => {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };

    const hide = () => {
      clearScheduled();
      activeElRef.current = null;
      setTip(null);
    };

    const positionAndShow = (el) => {
      if (!el || !document.contains(el)) return;
      const text =
        el.getAttribute("data-tooltip")?.trim() || readTooltipText(el);
      if (!text) return;

      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) return;

      // Prefer below for top header/toolbar buttons, above everywhere else
      const nearTop = rect.top < 70 || Boolean(el.closest(".adm-header, .flow-studio-topbar"));
      const placement = nearTop ? "bottom" : "top";
      const anchorX = rect.left + rect.width / 2;
      const anchorY = placement === "bottom" ? rect.bottom + TOOLTIP_OFFSET : rect.top - TOOLTIP_OFFSET;

      setTip({
        text,
        x: anchorX,
        y: anchorY,
        placement,
        arrowOffset: 0,
        anchorX,
      });
    };

    const scheduleShow = (rawTarget) => {
      const target = findTooltipTarget(rawTarget);
      if (!target) {
        hide();
        return;
      }
      // Suppress browser native popup immediately
      if (!target.hasAttribute("data-tooltip")) {
        readTooltipText(target);
      }
      if (activeElRef.current === target) return;
      clearScheduled();
      activeElRef.current = target;
      timerRef.current = window.setTimeout(() => {
        positionAndShow(target);
      }, SHOW_DELAY_MS);
    };

    const onMouseOver = (e) => scheduleShow(e.target);
    const onMouseOut = (e) => {
      if (!activeElRef.current) return;
      const related = e.relatedTarget;
      if (related && activeElRef.current.contains(related)) return;
      hide();
    };
    const onFocusIn = (e) => scheduleShow(e.target);
    const onFocusOut = () => hide();
    const onPointerDown = () => hide();
    const onScroll = () => hide();
    const onKeyDown = (e) => {
      if (e.key === "Escape") hide();
    };

    document.addEventListener("mouseover", onMouseOver, true);
    document.addEventListener("mouseout", onMouseOut, true);
    document.addEventListener("focusin", onFocusIn, true);
    document.addEventListener("focusout", onFocusOut, true);
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("scroll", onScroll, true);
    document.addEventListener("keydown", onKeyDown, true);

    return () => {
      clearScheduled();
      document.removeEventListener("mouseover", onMouseOver, true);
      document.removeEventListener("mouseout", onMouseOut, true);
      document.removeEventListener("focusin", onFocusIn, true);
      document.removeEventListener("focusout", onFocusOut, true);
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("scroll", onScroll, true);
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, []);

  // Clamp tooltip inside viewport horizontally & flip vertically if clipped
  useEffect(() => {
    if (!tip || !tooltipElRef.current) return;
    const tt = tooltipElRef.current;
    const rect = tt.getBoundingClientRect();
    let nextX = tip.x;
    let nextY = tip.y;
    let nextPlacement = tip.placement;
    let changed = false;

    const halfW = rect.width / 2;
    if (nextX - halfW < TOOLTIP_MARGIN) {
      nextX = halfW + TOOLTIP_MARGIN;
      changed = true;
    } else if (nextX + halfW > window.innerWidth - TOOLTIP_MARGIN) {
      nextX = window.innerWidth - halfW - TOOLTIP_MARGIN;
      changed = true;
    }

    if (nextPlacement === "bottom" && rect.bottom > window.innerHeight - TOOLTIP_MARGIN && activeElRef.current) {
      const elRect = activeElRef.current.getBoundingClientRect();
      nextY = elRect.top - TOOLTIP_OFFSET;
      nextPlacement = "top";
      changed = true;
    } else if (nextPlacement === "top" && rect.top < TOOLTIP_MARGIN && activeElRef.current) {
      const elRect = activeElRef.current.getBoundingClientRect();
      nextY = elRect.bottom + TOOLTIP_OFFSET;
      nextPlacement = "bottom";
      changed = true;
    }

    if (changed) {
      const arrowOffset = Math.max(
        -halfW + 10,
        Math.min(halfW - 10, tip.anchorX - nextX)
      );
      setTip((prev) =>
        prev
          ? { ...prev, x: nextX, y: nextY, placement: nextPlacement, arrowOffset }
          : null
      );
    }
  }, [tip]);

  if (!tip) return null;

  return (
    <div
      ref={tooltipElRef}
      role="tooltip"
      className={`bs-floating-tooltip is-${tip.placement}`}
      style={{
        left: `${Math.round(tip.x)}px`,
        top: `${Math.round(tip.y)}px`,
        "--tt-arrow-shift": `${Math.round(tip.arrowOffset || 0)}px`,
      }}
    >
      {tip.text}
    </div>
  );
}
