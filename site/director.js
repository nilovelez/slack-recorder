// Plays the three shots at the top of the page in a loop, until the visitor
// chooses one. Without JavaScript, or with reduced motion, the page simply
// stays on the shared screen.

const SHOT_MS = 5000;
const director = document.querySelector('.director');
const shots = ['shot-grid', 'shot-slides', 'shot-speaker'].map((id) => document.getElementById(id));

if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  let current = 0;
  director.style.setProperty('--shot-time', `${SHOT_MS}ms`);
  director.classList.add('playing');
  shots[current].checked = true;
  const timer = setInterval(() => {
    current = (current + 1) % shots.length;
    shots[current].checked = true;
  }, SHOT_MS);
  // Setting `checked` from code fires no event, so this only hears the visitor.
  // `click` also covers choosing the shot that is already on.
  for (const shot of shots) {
    shot.addEventListener('click', () => {
      clearInterval(timer);
      director.classList.remove('playing');
    });
  }
}
