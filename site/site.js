import '@fontsource/limelight';
import '@fontsource/im-fell-english';
// clips play only while they are on screen; with reduced motion they wait for a click
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, clips = document.querySelectorAll('video[data-auto]');
if (calm) for (const v of clips) v.controls = true;
else { const io = new IntersectionObserver((es) => { for (const e of es) e.isIntersecting ? e.target.play().catch(() => {}) : e.target.pause(); }, { threshold: 0.25 }); for (const v of clips) io.observe(v); }
