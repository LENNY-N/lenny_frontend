import { useSyncExternalStore } from 'react';
import type { ProposalResponse } from '@/api/types';

const STORAGE_PREFIX = 'lenny.web.provider.proposals.';
const listeners = new Set<() => void>();
let cachedKey: string | null = null;
let cachedRaw: string | null = null;
let cachedSnapshot: ProposalResponse[] = [];

const EMPTY_LIST: ProposalResponse[] = [];

function getStorageKey(accountId: string | undefined): string | null {
  if (!accountId || accountId.trim().length === 0) {
    return null;
  }
  return `${STORAGE_PREFIX}${accountId.trim()}`;
}

function readProposalsFromStorage(accountId: string | undefined): ProposalResponse[] {
  const key = getStorageKey(accountId);
  if (!key || typeof window === 'undefined') {
    return EMPTY_LIST;
  }

  let raw: string | null = null;
  try {
    raw = window.sessionStorage.getItem(key);
  } catch {
    return EMPTY_LIST;
  }

  if (key === cachedKey && raw === cachedRaw) {
    return cachedSnapshot;
  }

  if (!raw) {
    cachedKey = key;
    cachedRaw = null;
    cachedSnapshot = EMPTY_LIST;
    return EMPTY_LIST;
  }

  try {
    const parsed = JSON.parse(raw) as unknown;
    const list = Array.isArray(parsed)
      ? (parsed.filter(
          (item) =>
            Boolean(item) &&
            typeof item === 'object' &&
            typeof (item as ProposalResponse).id === 'string' &&
            typeof (item as ProposalResponse).requestId === 'string',
        ) as ProposalResponse[])
      : EMPTY_LIST;
    cachedKey = key;
    cachedRaw = raw;
    cachedSnapshot = list;
    return list;
  } catch {
    return EMPTY_LIST;
  }
}

function writeProposalsToStorage(accountId: string | undefined, items: ProposalResponse[]): void {
  const key = getStorageKey(accountId);
  if (!key || typeof window === 'undefined') {
    return;
  }
  const serialized = JSON.stringify(items);
  try {
    window.sessionStorage.setItem(key, serialized);
    cachedKey = key;
    cachedRaw = serialized;
    cachedSnapshot = items;
  } catch {
    // Ignore storage quota exceptions cleanly.
  }
  for (const listener of listeners) {
    listener();
  }
}

export function saveTrackedProposal(accountId: string | undefined, proposal: ProposalResponse): void {
  const current = readProposalsFromStorage(accountId);
  const existingIdx = current.findIndex(
    (item) => item.id === proposal.id || item.requestId === proposal.requestId,
  );
  const next =
    existingIdx >= 0
      ? current.map((item, idx) => (idx === existingIdx ? proposal : item))
      : [proposal, ...current];
  writeProposalsToStorage(accountId, next);
}

export function subscribeProviderProposals(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Caller-scoped session store for tracking `ProposalResponse` items submitted or withdrawn
 * by the signed-in provider, because OpenAPI has no `GET /providers/me/proposals` endpoint.
 */
export function useTrackedProviderProposals(accountId: string | undefined): ProposalResponse[] {
  return useSyncExternalStore(
    subscribeProviderProposals,
    () => readProposalsFromStorage(accountId),
    () => EMPTY_LIST,
  );
}
