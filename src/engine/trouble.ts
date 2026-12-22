/** The one page for when the game cannot go on: what happened, in words, and a way to try again. */
export function trouble(text: string) {
  if (document.getElementById('trouble')) return;
  const page = document.createElement('div'), p = document.createElement('p'), b = document.createElement('button');
  page.id = 'trouble'; page.setAttribute('role', 'alertdialog'); page.setAttribute('aria-label', text);
  page.style.cssText = 'position:fixed;inset:0;z-index:60;display:grid;align-content:center;justify-items:center;gap:1rem;padding:2rem;text-align:center;background:#050403e6;color:var(--bone)';
  p.style.cssText = 'margin:0;max-width:44rem;font-size:max(2.2rem,18px);line-height:1.45';
  p.textContent = text; b.className = 'start lk-btn main'; b.type = 'button'; b.textContent = 'Try again';
  b.addEventListener('click', () => location.reload());
  page.append(p, b); document.body.append(page); b.focus();
}
