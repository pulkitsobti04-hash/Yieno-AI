// Shared page lock for drawers and dialogs. Multiple overlays can coexist
// without one closing the scroll lock while another remains open.
const locks = new Set();
let previousOverflow = '';
let resumeLenis = false;

export function lockPageScroll() {
  const token = Symbol('page-scroll-lock');
  if (locks.size === 0) {
    previousOverflow = document.body.style.overflow;
    const lenis = window._nmLenis;
    resumeLenis = !!lenis && !lenis.isStopped;
    if (resumeLenis) lenis.stop();
    document.body.style.overflow = 'hidden';
  }
  locks.add(token);
  let released = false;
  return () => {
    if (released) return;
    released = true;
    locks.delete(token);
    if (locks.size) return;
    document.body.style.overflow = previousOverflow;
    if (resumeLenis) window._nmLenis?.start();
    resumeLenis = false;
  };
}
