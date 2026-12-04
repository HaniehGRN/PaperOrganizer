import { useEffect, useState } from 'react';
import type { PaperReference } from '../shared/libraryMindMap';
import type { PaperDetails } from '../shared/paperDetails';
import { api, json } from './api';

export function usePaperDetails(references: PaperReference[]) {
  const [result, setResult] = useState<{ references: PaperReference[]; papers: PaperDetails[]; error?: string }>();

  useEffect(() => {
    if (!references.length) return;
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      const papers: PaperDetails[] = [];
      try {
        for (let start = 0; start < references.length; start += 200) {
          const batch = references.slice(start, start + 200);
          papers.push(...await api<PaperDetails[]>('/articles/details', { ...json('POST', batch), signal }));
        }
        if (!signal.aborted) setResult({ references, papers });
      } catch (error) {
        if (!signal.aborted) setResult({ references, papers: [], error: error instanceof Error ? error.message : 'Could not load paper details.' });
      }
    }
    void load();
    return () => controller.abort();
  }, [references]);

  const current = result?.references === references ? result : undefined;
  return { papers: current?.papers ?? [], error: current?.error, loading: references.length > 0 && !current };
}
