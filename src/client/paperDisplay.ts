import { catalogPaperKey, type PaperCatalogRow } from '../shared/paperCatalog';

export function localAddedDay(value: string) {
  const date = new Date(value);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

const addedDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });
export function formatAddedDate(value: string) {
  return addedDate.format(new Date(value));
}

export function paperWorkspaceLink(paper: PaperCatalogRow) {
  return `/papers?${new URLSearchParams({ paper: catalogPaperKey(paper) })}`;
}
