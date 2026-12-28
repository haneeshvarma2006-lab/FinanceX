/** Paper falls once over the page. Nothing happens for someone who asked for less motion (globals.css). */
export function celebrate() {
  const layer = document.createElement('div');
  layer.setAttribute('aria-hidden', 'true');
  layer.className = 'pointer-events-none fixed inset-0 z-50 overflow-hidden';
  const tones = ['bg-accent', 'bg-positive', 'bg-warning', 'bg-sun'];
  for (let i = 0; i < 44; i++) {
    const paper = document.createElement('i');
    paper.className = `confetti absolute -top-4 h-3 w-2 ${tones[i % tones.length]}`;
    paper.style.left = `${Math.random() * 100}%`;
    paper.style.setProperty('--drift', `${Math.random() * 160 - 80}px`);
    paper.style.setProperty('--turn', `${Math.random() * 900 - 450}deg`);
    paper.style.setProperty('--late', `${Math.random() * 350}ms`);
    layer.append(paper);
  }
  document.body.append(layer);
  setTimeout(() => layer.remove(), 2700);
}
