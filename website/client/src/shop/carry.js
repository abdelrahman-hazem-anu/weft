// The picture you press flies to its place on the next page. Only one picture may carry the name at a time.
// `from` tells the row of new pieces from the cards, because one piece can hang in both.
export const carried = { slug: '', from: '' };
export function carry(slug, el, from = 'card') {
  carried.slug = slug; carried.from = from;
  document.querySelectorAll('[data-carries]').forEach(x => { x.style.viewTransitionName = 'none'; });
  if (el) { el.dataset.carries = ''; el.style.viewTransitionName = 'piece'; }
}
