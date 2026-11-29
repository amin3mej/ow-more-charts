export interface Layout {
  order: string[];
  hidden: string[];
  theme: 'light' | 'dark';
}

const key = 'ow-more-charts.layout.v1';
export function loadLayout(ids: string[]): Layout {
  const defaults: Layout = {
    order: ids, hidden: [], theme: matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light',
  };
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? '{}');
    const known = (value: unknown) => Array.isArray(value) ?
      [...new Set(value.filter((id): id is string => typeof id === 'string' && ids.includes(id)))] : [];
    const order = known(saved.order);
    return { order: [...order, ...ids.filter(id => !order.includes(id))], hidden: known(saved.hidden),
      theme: saved.theme === 'dark' || saved.theme === 'light' ? saved.theme : defaults.theme };
  } catch {
    return defaults;
  }
}

export function saveLayout(layout: Layout) {
  try {
    localStorage.setItem(key, JSON.stringify(layout));
  } catch {
    // The current layout still works when browser storage is unavailable.
  }
}
