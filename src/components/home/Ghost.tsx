import { useEffect, useRef } from 'react';

const MAX_SHIFT = 9; // In viewBox units: keeps the pupil inside the eye
const FULL_SHIFT_DISTANCE = 200; // Pointer distance in px at which the pupil stops moving
const IDLE_AFTER_MS = 3500; // Without a pointer this long, the ghost starts looking around by itself
const GLANCE_EVERY_MS = [1400, 3200] as const; // Pause between two idle glances
const STARTLE_MS = 650; // How long the pupils stay wide after a tap

/**
 * The tuanpc ghost. Its eyes follow the mouse. With nobody pointing at it (or on a touch screen,
 * where there is no hover) it looks around by itself, and a tap makes it look at the tap and widen
 * its eyes. Nothing moves when the visitor asked for less motion.
 */
function Ghost() {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const pupils = Array.from(svg.querySelectorAll<SVGCircleElement>('.ghost-pupil'));
    let frame = 0;
    let idleTimer = 0;
    let glanceTimer = 0;
    let startleTimer = 0;

    const aimAt = (x: number, y: number, scale = 1) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const box = svg.getBoundingClientRect();
        const unit = box.width / 270;
        pupils.forEach((pupil) => {
          const dx = x - (box.left + Number(pupil.getAttribute('cx')) * unit);
          const dy = y - (box.top + Number(pupil.getAttribute('cy')) * unit);
          const distance = Math.hypot(dx, dy) || 1;
          const shift = MAX_SHIFT * Math.min(1, distance / FULL_SHIFT_DISTANCE);
          pupil.style.transform = `translate(${(dx / distance) * shift}px, ${(dy / distance) * shift}px)${
            scale === 1 ? '' : ` scale(${scale})`
          }`;
        });
      });
    };

    // A random glance within the eye, never leaving it
    const glance = () => {
      const angle = Math.random() * Math.PI * 2;
      const shift = MAX_SHIFT * (0.35 + Math.random() * 0.65);
      cancelAnimationFrame(frame);
      pupils.forEach((pupil) => {
        pupil.style.transform = `translate(${Math.cos(angle) * shift}px, ${Math.sin(angle) * shift}px)`;
      });
      glanceTimer = window.setTimeout(glance, GLANCE_EVERY_MS[0] + Math.random() * (GLANCE_EVERY_MS[1] - GLANCE_EVERY_MS[0]));
    };

    const stayAttentive = () => {
      window.clearTimeout(idleTimer);
      window.clearTimeout(glanceTimer);
      idleTimer = window.setTimeout(glance, IDLE_AFTER_MS);
    };

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      stayAttentive();
      aimAt(event.clientX, event.clientY);
    };

    const onPointerDown = (event: PointerEvent) => {
      stayAttentive();
      aimAt(event.clientX, event.clientY, 1.25);
      window.clearTimeout(startleTimer);
      startleTimer = window.setTimeout(() => aimAt(event.clientX, event.clientY), STARTLE_MS);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    stayAttentive();
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(idleTimer);
      window.clearTimeout(glanceTimer);
      window.clearTimeout(startleTimer);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, []);

  return (
    <svg ref={svgRef} className="ghost" viewBox="0 0 270 250" aria-hidden="true" focusable="false">
      <path d="M135 4C82 4 45 44 40 96c-2 26-3 46-10 60-6 11-15 16-25 18 10 8 26 11 42 9 2 14 5 32 9 44 10 1 15-10 24-10s14 23 27 23 16-15 28-15 16 15 28 15 18-23 27-23 14 11 24 10c4-12 7-30 9-44 16 2 32-1 42-9-10-2-19-7-25-18-7-14-8-34-10-60C225 44 188 4 135 4Z" fill="#cfcbe2"/>
      <path d="M135 4C82 4 45 44 40 96c-2 26-3 46-10 60-6 11-15 16-25 18 14 5 31 6 47 2 2 13 5 27 9 39 8 0 12-9 21-9s14 22 26 22 15-15 27-15 15 15 27 15 17-22 26-22 13 9 21 9c4-12 7-26 9-39 16 4 33 3 47-2-10-2-19-7-25-18-7-14-8-34-10-60C225 44 188 4 135 4Z" fill="#fff"/>
      <g fill="#15122e">
      <path d="M74 78c4 5 9 6 16 9l33 20c0 17-9 28-23 28-15 0-25-12-25-28 0-7 2-13 5-17-4-3-6-7-6-12Z"/>
      <path d="M196 78c-4 5-9 6-16 9l-33 20c0 17 9 28 23 28 15 0 25-12 25-28 0-7-2-13-5-17 4-3 6-7 6-12Z"/>
      <path d="M99 143c8 3 15 3 19 2 2 7 4 11 7 11s5-6 7-11h7c2 5 4 11 7 11s5-4 7-11c5 1 11 1 19-2 0 26-13 45-37 45s-36-19-36-45Z"/>
      </g>
      <path d="M115 181c1-10 9-14 20-8 11-6 19-2 20 8-6 5-13 7-20 7s-14-2-20-7Z" fill="#e8434f"/>
      <g>
      <circle className="ghost-pupil" cx="101" cy="110" r="9.5" fill="#fff"/>
      </g>
      <g>
      <circle className="ghost-pupil" cx="169" cy="110" r="9.5" fill="#fff"/>
      </g>
    </svg>
  );
}

export default Ghost;
