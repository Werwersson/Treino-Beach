// Módulo de sincronização offline-first e Realtime com Supabase

import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../config.js';
import {
  getWorkouts,
  getPendingIds,
  removePendingIds,
  applyServerPushAcks,
  mergeServerWorkoutsLWW,
  getLastSyncAt,
  setLastSyncAt,
} from './storage.js';
import { translateSyncError } from './utils.js';

const SUPABASE_CDN_URL = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm';

let supabaseClient = null;
let initPromise = null;
let syncInFlight = null;
let realtimeChannel = null;

const listeners = {
  onStatusChange: () => {},
  onDataChanged: () => {},
  onSessionExpired: () => {},
};

let currentStatus = navigator.onLine ? 'local' : 'offline';
let lastErrorMessage = '';

export function isSupabaseConfigured() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return false;
  if (SUPABASE_URL.includes('SEU-PROJETO') || SUPABASE_ANON_KEY.includes('SUA-SUPABASE-ANON-KEY')) {
    return false;
  }
  try {
    const u = new URL(SUPABASE_URL);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

export async function getSupabaseClient() {
  if (!isSupabaseConfigured()) return null;
  if (supabaseClient) return supabaseClient;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      const mod = await import(SUPABASE_CDN_URL);
      const createClient = mod.createClient;
      if (typeof createClient !== 'function') return null;
      supabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      });
      return supabaseClient;
    } catch {
      return null;
    } finally {
      initPromise = null;
    }
  })();

  return initPromise;
}

export function setSyncCallbacks({ onStatusChange, onDataChanged, onSessionExpired } = {}) {
  if (onStatusChange) listeners.onStatusChange = onStatusChange;
  if (onDataChanged) listeners.onDataChanged = onDataChanged;
  if (onSessionExpired) listeners.onSessionExpired = onSessionExpired;
}

function updateStatus(status, errorMessage = '') {
  currentStatus = status;
  lastErrorMessage = errorMessage;
  listeners.onStatusChange({ status, errorMessage });
}

export function getSyncState() {
  return { status: currentStatus, errorMessage: lastErrorMessage };
}

function maxISO(a, b) {
  if (!a) return b || null;
  if (!b) return a || null;
  return new Date(a).getTime() >= new Date(b).getTime() ? a : b;
}

function isAuthError(err) {
  const status = err?.status || err?.code;
  const msg = String(err?.message || '').toLowerCase();
  return (
    status === 401 ||
    status === 'PGRST301' ||
    msg.includes('jwt') ||
    msg.includes('token') ||
    msg.includes('not authenticated')
  );
}

// Sincronização em 4 passos: push -> pull incremental -> LWW -> exclusões lógicas
export async function syncNow({ user = null } = {}) {
  if (!navigator.onLine) {
    updateStatus('offline');
    return { ok: false, reason: 'offline' };
  }

  const client = await getSupabaseClient();
  if (!client) {
    updateStatus('local');
    return { ok: false, reason: 'unconfigured' };
  }

  let activeUser = user;
  if (!activeUser) {
    try {
      const { data } = await client.auth.getSession();
      activeUser = data?.session?.user || null;
    } catch {
      activeUser = null;
    }
  }

  if (!activeUser) {
    updateStatus('local');
    return { ok: false, reason: 'unauthenticated' };
  }

  if (syncInFlight) return syncInFlight;

  syncInFlight = (async () => {
    updateStatus('syncing');
    try {
      let maxServerUpdatedAt = getLastSyncAt();

      // 1. Enviar (upsert) os treinos pendentes sem duplicar
      const pendingIds = getPendingIds();
      if (pendingIds.length > 0) {
        const allLocal = getWorkouts(true);
        const byId = new Map(allLocal.map((w) => [w.id, w]));
        const rowsToPush = [];
        const missingIds = [];

        for (const id of pendingIds) {
          const item = byId.get(id);
          if (!item) {
            missingIds.push(id);
            continue;
          }
          rowsToPush.push({
            id: item.id,
            user_id: activeUser.id,
            date: item.date,
            tpl: item.tpl,
            data: item.data,
            created_at: item.created_at,
            updated_at: item.updated_at,
            deleted_at: item.deleted_at,
          });
        }

        if (missingIds.length > 0) {
          removePendingIds(missingIds);
        }

        const BATCH_SIZE = 100;
        for (let i = 0; i < rowsToPush.length; i += BATCH_SIZE) {
          const batch = rowsToPush.slice(i, i + BATCH_SIZE);
          const { data: ackRows, error: pushError } = await client
            .from('workouts')
            .upsert(batch, { onConflict: 'id' })
            .select('id, date, tpl, data, created_at, updated_at, deleted_at');

          if (pushError) throw pushError;

          if (Array.isArray(ackRows) && ackRows.length > 0) {
            applyServerPushAcks(ackRows);
            for (const r of ackRows) {
              maxServerUpdatedAt = maxISO(maxServerUpdatedAt, r.updated_at);
            }
          }
          removePendingIds(batch.map((r) => r.id));
        }
      }

      // 2. Buscar do servidor o que mudou desde o último sync
      const lastSyncAt = getLastSyncAt();
      const pulledRows = [];
      const PAGE_SIZE = 500;
      let offset = 0;

      while (true) {
        let query = client
          .from('workouts')
          .select('id, date, tpl, data, created_at, updated_at, deleted_at')
          .eq('user_id', activeUser.id)
          .order('updated_at', { ascending: true })
          .range(offset, offset + PAGE_SIZE - 1);

        if (lastSyncAt) {
          query = query.gt('updated_at', lastSyncAt);
        }

        const { data: page, error: pullError } = await query;
        if (pullError) throw pullError;

        if (!Array.isArray(page) || page.length === 0) break;
        pulledRows.push(...page);
        if (page.length < PAGE_SIZE) break;
        offset += PAGE_SIZE;
      }

      // 3 e 4. Resolver conflitos (LWW) e aplicar exclusões lógicas
      let dataChanged = false;
      if (pulledRows.length > 0) {
        const res = mergeServerWorkoutsLWW(pulledRows);
        dataChanged = res.changed;
        for (const r of pulledRows) {
          maxServerUpdatedAt = maxISO(maxServerUpdatedAt, r.updated_at);
        }
      }

      if (maxServerUpdatedAt) {
        setLastSyncAt(maxServerUpdatedAt);
      }

      updateStatus('synced');
      if (dataChanged) {
        listeners.onDataChanged();
      }
      return { ok: true, pulled: pulledRows.length };
    } catch (err) {
      if (!navigator.onLine) {
        updateStatus('offline');
        return { ok: false, reason: 'offline' };
      }
      if (isAuthError(err)) {
        updateStatus('error', translateSyncError(err));
        listeners.onSessionExpired();
        return { ok: false, reason: 'auth' };
      }
      updateStatus('error', translateSyncError(err));
      return { ok: false, reason: 'error' };
    } finally {
      syncInFlight = null;
    }
  })();

  return syncInFlight;
}

// Supabase Realtime para atualizar a tela quando outro aparelho salvar
export async function subscribeRealtime(userId) {
  await unsubscribeRealtime();
  if (!userId || !navigator.onLine) return;

  const client = await getSupabaseClient();
  if (!client) return;

  realtimeChannel = client
    .channel(`workouts-sync-${userId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'workouts',
        filter: `user_id=eq.${userId}`,
      },
      (payload) => {
        if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
          if (payload.new) {
            const { changed } = mergeServerWorkoutsLWW([payload.new]);
            if (payload.new.updated_at) {
              setLastSyncAt(maxISO(getLastSyncAt(), payload.new.updated_at));
            }
            if (changed) {
              listeners.onDataChanged();
            }
          }
        } else if (payload.eventType === 'DELETE') {
          // Caso haja exclusão física direta no banco, marca exclusão lógica localmente
          if (payload.old?.id) {
            const nowIso = new Date().toISOString();
            const existing = getWorkouts(true).find((w) => w.id === payload.old.id);
            if (existing && !existing.deleted_at) {
              mergeServerWorkoutsLWW([{ ...existing, deleted_at: nowIso, updated_at: nowIso }]);
              listeners.onDataChanged();
            }
          }
        }
      }
    )
    .subscribe();
}

export async function unsubscribeRealtime() {
  if (realtimeChannel && supabaseClient) {
    try {
      await supabaseClient.removeChannel(realtimeChannel);
    } catch {
      // Ignora erro ao encerrar canal
    }
  }
  realtimeChannel = null;
}

export function setOfflineOrLocalStatus(isAuthenticated) {
  if (!navigator.onLine) {
    updateStatus('offline');
  } else if (isAuthenticated) {
    updateStatus(getPendingIds().length > 0 ? 'syncing' : 'synced');
  } else {
    updateStatus('local');
  }
}
