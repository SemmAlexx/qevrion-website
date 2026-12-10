import { categories } from '../lib/categories';

const catalog = document.querySelector<HTMLElement>('[data-catalog]');
if (catalog) {
  const search = catalog.querySelector<HTMLInputElement>('#product-search')!;
  const sort = catalog.querySelector<HTMLSelectElement>('#product-sort')!;
  const cards = Array.from(catalog.querySelectorAll<HTMLElement>('[data-product]'));
  const filters = Array.from(catalog.querySelectorAll<HTMLButtonElement>('[data-filter]'));
  const grid = catalog.querySelector<HTMLElement>('[data-catalog-grid]')!;
  const empty = catalog.querySelector<HTMLElement>('[data-catalog-empty]')!;
  const reset = catalog.querySelector<HTMLButtonElement>('[data-reset-filters]')!;
  let category = 'all';

  const readUrl = () => {
    const params = new URLSearchParams(window.location.search);
    const requested = params.get('category');
    category = categories.some((item) => item.id === requested) ? requested! : 'all';
    search.value = (params.get('q') ?? '').slice(0, 100);
    sort.value = params.get('sort') === 'name' ? 'name' : 'featured';
  };

  const update = (writeUrl = true) => {
    const query = search.value.trim().toLowerCase();
    let count = 0;
    const ordered = [...cards].sort((a, b) => sort.value === 'name'
      ? a.dataset.name!.localeCompare(b.dataset.name!)
      : Number(b.dataset.featured === 'true') - Number(a.dataset.featured === 'true') || Number(a.dataset.order) - Number(b.dataset.order) || a.dataset.name!.localeCompare(b.dataset.name!));
    for (const card of ordered) {
      card.hidden = !((category === 'all' || card.dataset.category === category) && card.dataset.search!.includes(query));
      if (!card.hidden) count++;
      grid.append(card);
    }
    filters.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.filter === category)));
    catalog.querySelector<HTMLElement>('[data-catalog-count]')!.textContent = `${count} ${count === 1 ? 'product' : 'products'}`;
    empty.hidden = count !== 0;
    const filtered = category !== 'all' || query.length > 0;
    const noMatches = filtered && cards.length > 0;
    catalog.querySelector<HTMLElement>('[data-empty-label]')!.textContent = noMatches ? 'KEEP EXPLORING' : 'THE NEXT CHAPTER';
    catalog.querySelector<HTMLElement>('[data-empty-title]')!.textContent = noMatches ? 'No matches in this orbit.' : 'A universe taking shape.';
    catalog.querySelector<HTMLElement>('[data-empty-description]')!.textContent = noMatches ? 'Try a different search or explore another category.' : 'Our product catalog is being prepared. Published products will appear here with verified features, pricing, and availability.';
    reset.hidden = !filtered;
    const params = new URLSearchParams();
    if (category !== 'all') params.set('category', category);
    if (search.value.trim()) params.set('q', search.value.trim());
    if (sort.value === 'name') params.set('sort', 'name');
    if (writeUrl) window.history.replaceState(null, '', `${window.location.pathname}${params.size ? `?${params}` : ''}`);
  };

  readUrl();
  catalog.querySelectorAll<HTMLElement>('[data-catalog-controls]').forEach((element) => { element.hidden = false; });
  update(false);
  search.addEventListener('input', () => update());
  sort.addEventListener('change', () => update());
  filters.forEach((button) => button.addEventListener('click', () => { category = button.dataset.filter!; update(); }));
  reset.addEventListener('click', () => { category = 'all'; search.value = ''; update(); search.focus(); });
  window.addEventListener('popstate', () => { readUrl(); update(false); });
}
