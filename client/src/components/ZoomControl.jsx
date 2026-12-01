import React from "react";
import { useZoom } from "../utils/zoom";

// Accessibility zoom for mobile/PWA where pinch zoom may be unavailable.
export default function ZoomControl({ className = "" }) {
  const [zoom, setZoom] = useZoom();
  return (
    <div className={"ui-zoom " + className} aria-label="Text size">
      <button type="button" onClick={() => setZoom(zoom - 0.15)} aria-label="Decrease text size" title="Decrease text size">A−</button>
      <button type="button" className="ui-zoom-level" onClick={() => setZoom(1)} aria-label="Reset text size to 100 percent" title="Reset text size">{Math.round(zoom * 100)}%</button>
      <button type="button" onClick={() => setZoom(zoom + 0.15)} aria-label="Increase text size" title="Increase text size">A+</button>
    </div>
  );
}
