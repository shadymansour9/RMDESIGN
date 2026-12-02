import { useEffect, useRef, useState } from "react";
import "./CustomCursor.css";

/**
 * Minimal custom cursor — a soft dot that grows on interactive elements.
 * Hidden on touch devices (relies on hover capability), and hidden until the
 * mouse actually moves over the page (so it never sits in the corner).
 */
export default function CustomCursor() {
  const dotRef = useRef(null);
  const ringRef = useRef(null);
  const [supported, setSupported] = useState(false);

  // 1) Only on devices with a real mouse.
  useEffect(() => {
    setSupported(window.matchMedia("(hover: hover) and (pointer: fine)").matches);
  }, []);

  // 2) Once the elements are rendered, follow the mouse.
  useEffect(() => {
    if (!supported) return undefined;
    const dot = dotRef.current;
    const ring = ringRef.current;
    if (!dot || !ring) return undefined;

    let mouseX = 0;
    let mouseY = 0;
    let ringX = 0;
    let ringY = 0;
    let seen = false;

    const show = (on) => {
      dot.classList.toggle("is-visible", on);
      ring.classList.toggle("is-visible", on);
    };

    const onMove = (e) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
      if (!seen) {
        // First move: jump the ring to the pointer instead of flying in from 0,0.
        seen = true;
        ringX = mouseX;
        ringY = mouseY;
      }
      show(true);
      dot.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0) translate(-50%, -50%)`;
    };

    const onLeave = () => show(false);

    const lerp = (a, b, n) => (1 - n) * a + n * b;
    let raf = 0;
    const tick = () => {
      ringX = lerp(ringX, mouseX, 0.18);
      ringY = lerp(ringY, mouseY, 0.18);
      ring.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate(-50%, -50%)`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    const interactiveSelector = "a, button, [data-cursor='hover'], input, textarea, select, label";
    const onOver = (e) => {
      if (e.target.closest && e.target.closest(interactiveSelector)) ring.classList.add("is-hover");
    };
    const onOut = (e) => {
      if (e.target.closest && e.target.closest(interactiveSelector)) ring.classList.remove("is-hover");
    };

    window.addEventListener("mousemove", onMove, { passive: true });
    document.documentElement.addEventListener("mouseleave", onLeave);
    document.addEventListener("mouseover", onOver);
    document.addEventListener("mouseout", onOut);

    return () => {
      window.removeEventListener("mousemove", onMove);
      document.documentElement.removeEventListener("mouseleave", onLeave);
      document.removeEventListener("mouseover", onOver);
      document.removeEventListener("mouseout", onOut);
      cancelAnimationFrame(raf);
    };
  }, [supported]);

  if (!supported) return null;

  return (
    <>
      <div ref={ringRef} className="rm-cursor rm-cursor--ring" aria-hidden />
      <div ref={dotRef} className="rm-cursor rm-cursor--dot" aria-hidden />
    </>
  );
}
