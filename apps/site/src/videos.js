/* global document, IntersectionObserver, matchMedia, navigator */
// Plays each video once, when it comes into view. Its controls pause it or play it again.
// Without this script, or when animations are not wanted, it waits for a click.
const isQuiet =
  matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.connection?.saveData === true;

if (!isQuiet) {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        observer.unobserve(target);
        // The browser may refuse: the controls stay.
        target.play().catch(() => {});
      }
    },
    { threshold: 0.6 },
  );
  for (const video of document.querySelectorAll('video')) observer.observe(video);
}
