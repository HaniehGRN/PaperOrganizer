export const libraryFilterDefaults = { q: '', author: '', keyword: '', date: '', status: '', priority: '', sort: 'updatedAt', direction: 'desc' };
export type LibraryFilterKey = keyof typeof libraryFilterDefaults;
export type LibraryFiltersState = typeof libraryFilterDefaults;
export const libraryFilterKeys = Object.keys(libraryFilterDefaults) as LibraryFilterKey[];
export const extraKeys = ['author', 'keyword', 'date', 'status', 'priority'] as const;
export const libraryDatePattern = /^\d{4}(?:-\d{2}(?:-\d{2})?)?$/;

export function hasPaperFilters(filters: LibraryFiltersState) {
  return filters.q.trim() !== '' || extraKeys.some(key => filters[key].trim() !== '');
}

