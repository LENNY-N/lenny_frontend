// Admin responses may be flat while the public/mobile catalog is nested.
export function categoryHierarchy(categories) {
  const records = new Map();
  function collect(items, parentId = null) {
    for (const category of items) {
      const parent = category.parentId ?? parentId;
      records.set(category.id, { ...category, parentId: parent, subcategories: [] });
      collect(category.subcategories || [], category.id);
    }
  }
  collect(categories);
  const roots = [];
  for (const category of records.values()) {
    if (!category.parentId) {
      roots.push(category);
      continue;
    }
    const parent = records.get(category.parentId);
    if (!parent || parent.parentId) throw new Error("Invalid category hierarchy. Refresh the catalog.");
    parent.subcategories.push(category);
  }
  const byName = (a, b) => a.name.en.localeCompare(b.name.en);
  roots.sort(byName);
  roots.forEach(category => category.subcategories.sort(byName));
  return roots;
}
