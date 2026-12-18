// Shared timing and maximum scale for the native canvas and editor preview.
export const resultPulse = { delay: 320, period: 1800, scale: 1.035 };

// Keep the backdrop mounted until the exit finishes so taps never reach the board.
export function createDialogs(signal) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  function animate(layer, opening, done) {
    if (!layer.animate || reduced.matches || document.hidden) {
      done?.();
      return;
    }
    const card = layer.querySelector('.modal-card');
    const small = 'translateY(10px) scale(.94)';
    const timing = { duration: 180, easing: opening ? 'ease-out' : 'ease-in' };
    const opacity = opening ? [0,1] : [getComputedStyle(layer).opacity,0];
    const transform = opening ? [small,'none'] : [getComputedStyle(card).transform,small];
    const fade = layer.animate({opacity}, timing);
    card.animate({transform}, timing);
    if (done) fade.onfinish = () => { if (!signal.aborted) done(); };
  }

  function open(layer) {
    if (!layer.hidden) return;
    layer.hidden = false;
    animate(layer,true);
  }

  function close(layer, after) {
    if (layer.hidden || layer.hasAttribute('data-closing')) return;
    layer.setAttribute('data-closing','');
    animate(layer,false,() => {
      layer.hidden = true;
      layer.removeAttribute('data-closing');
      after?.();
    });
  }
  return {open,close};
}
