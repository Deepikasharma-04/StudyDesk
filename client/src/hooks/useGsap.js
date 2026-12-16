import { useEffect, useLayoutEffect } from 'react';
import gsap from 'gsap';

export const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Fades children marked data-anim in one after another. */
export function useStagger(ref, deps) {
  useLayoutEffect(() => {
    if (reduced() || !ref.current) return undefined;
    const ctx = gsap.context(() => gsap.from('[data-anim]', { y: 16, opacity: 0, duration: 0.45, stagger: 0.06, ease: 'power2.out', clearProps: 'all' }), ref);
    return () => ctx.revert();
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Press feedback on every button and nav link (event delegation). */
export function usePressFx() {
  useEffect(() => {
    if (reduced()) return undefined;
    let el;
    const sel = 'button, .nav-link, a.btn';
    const down = (e) => { el = e.target.closest(sel); if (el) gsap.to(el, { scale: 0.95, duration: 0.12 }); };
    const up = () => { if (el) gsap.to(el, { scale: 1, duration: 0.4, ease: 'elastic.out(1,.5)' }); el = null; };
    document.addEventListener('pointerdown', down);
    document.addEventListener('pointerup', up);
    document.addEventListener('pointercancel', up);
    return () => { document.removeEventListener('pointerdown', down); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up); };
  }, []);
}
