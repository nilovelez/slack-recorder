// Plays the three shots at the top of the page once, in under five seconds,
// and stops on the shared slide. Any choice by the visitor stops it. Without
// JavaScript, or with reduced motion, the page simply starts on the slide.

const shots = ['shot-grid', 'shot-speaker', 'shot-slides'].map((id) => document.getElementById(id));

if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  let timer = null;
  const show = (index) => {
    shots[index].checked = true;
    if (index < shots.length - 1) timer = setTimeout(show, 2000, index + 1);
  };
  // Setting `checked` from code fires no event, so this only hears the visitor.
  for (const shot of shots) shot.addEventListener('change', () => clearTimeout(timer));
  show(0);
}
