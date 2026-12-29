// Módulo isolado de armazenamento local (localStorage) — base offline-first

import { validateAndSanitizeWorkout } from './utils.js';

const PREFIX = 'diario_treino_v1_';
const KEYS = {
  WORKOUTS: `${PREFIX}workouts`,
  PENDING_IDS: `${PREFIX}pending_ids`,
  LAST_SYNC_AT: `${PREFIX}last_sync_at`,
  OWNER_USER_ID: `${PREFIX}owner_user_id`,
  OWNER_EMAIL: `${PREFIX}owner_email`,
  REMEMBERED_EMAIL: `${PREFIX}remembered_email`,
  CYCLE_START_DATE: `${PREFIX}cycle_start_date`,
  DRAFT: `${PREFIX}draft`,
};

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function sortWorkoutsDesc(list) {
  return [...list].sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return String(b.created_at || '').localeCompare(String(a.created_at || ''));
  });
}

// Retorna os treinos locais (por padrão, apenas os não excluídos)
export function getWorkouts(includeDeleted = false) {
  const rawList = readJSON(KEYS.WORKOUTS, []);
  if (!Array.isArray(rawList)) return [];
  const valid = [];
  for (const item of rawList) {
    try {
      const clean = validateAndSanitizeWorkout(item);
      if (includeDeleted || !clean.deleted_at) {
        valid.push(clean);
      }
    } catch {
      // Ignora entradas corrompidas no storage local
    }
  }
  return sortWorkoutsDesc(valid);
}

export function getWorkoutById(id) {
  return getWorkouts(true).find((w) => w.id === id) || null;
}

function setWorkoutsRaw(list) {
  writeJSON(KEYS.WORKOUTS, sortWorkoutsDesc(list));
}

// Fila de pendências sem duplicatas
export function getPendingIds() {
  const raw = readJSON(KEYS.PENDING_IDS, []);
  if (!Array.isArray(raw)) return [];
  return Array.from(new Set(raw.filter((id) => typeof id === 'string' && id.length > 0)));
}

export function addPendingId(id) {
  if (!id) return;
  const set = new Set(getPendingIds());
  set.add(id);
  writeJSON(KEYS.PENDING_IDS, Array.from(set));
}

export function removePendingIds(idsToRemove) {
  const removeSet = new Set(idsToRemove);
  const next = getPendingIds().filter((id) => !removeSet.has(id));
  writeJSON(KEYS.PENDING_IDS, next);
}

export function markAllActiveWorkoutsPending() {
  const active = getWorkouts(false);
  const set = new Set(getPendingIds());
  for (const w of active) {
    set.add(w.id);
  }
  writeJSON(KEYS.PENDING_IDS, Array.from(set));
}

// Salva ou atualiza um treino localmente e adiciona na fila se necessário
export function saveWorkoutLocal(workout, { markPending = true } = {}) {
  const clean = validateAndSanitizeWorkout(workout);
  const all = getWorkouts(true);
  const idx = all.findIndex((w) => w.id === clean.id);
  if (idx >= 0) {
    all[idx] = clean;
  } else {
    all.push(clean);
  }
  setWorkoutsRaw(all);
  if (markPending) {
    addPendingId(clean.id);
  }
  return clean;
}

// Exclusão lógica local para sincronizar com outros aparelhos
export function softDeleteWorkoutLocal(id, { markPending = true } = {}) {
  const all = getWorkouts(true);
  const idx = all.findIndex((w) => w.id === id);
  if (idx < 0) return false;
  const nowIso = new Date().toISOString();
  all[idx] = {
    ...all[idx],
    deleted_at: nowIso,
    updated_at: nowIso,
  };
  setWorkoutsRaw(all);
  if (markPending) {
    addPendingId(id);
  }
  return true;
}

// Atualiza timestamps locais após confirmação do servidor (mantendo coerência LWW)
export function applyServerPushAcks(serverRows) {
  if (!Array.isArray(serverRows) || serverRows.length === 0) return;
  const all = getWorkouts(true);
  const byId = new Map(all.map((w) => [w.id, w]));

  for (const rawRow of serverRows) {
    try {
      const clean = validateAndSanitizeWorkout(rawRow);
      const local = byId.get(clean.id);
      if (!local || new Date(clean.updated_at).getTime() >= new Date(local.updated_at).getTime()) {
        byId.set(clean.id, clean);
      }
    } catch {
      // Ignora linha inválida
    }
  }
  setWorkoutsRaw(Array.from(byId.values()));
}

// Mescla atualizações vindas do servidor usando "última escrita vence" (updated_at)
export function mergeServerWorkoutsLWW(serverRows) {
  if (!Array.isArray(serverRows) || serverRows.length === 0) return { changed: false };
  const all = getWorkouts(true);
  const byId = new Map(all.map((w) => [w.id, w]));
  const pendingSet = new Set(getPendingIds());
  let changed = false;

  for (const rawRow of serverRows) {
    let serverItem;
    try {
      serverItem = validateAndSanitizeWorkout(rawRow);
    } catch {
      continue;
    }

    const localItem = byId.get(serverItem.id);
    if (!localItem) {
      byId.set(serverItem.id, serverItem);
      changed = true;
      continue;
    }

    const serverTime = new Date(serverItem.updated_at).getTime();
    const localTime = new Date(localItem.updated_at).getTime();

    // Se local está pendente e é estritamente mais recente que o servidor, mantém o local
    if (pendingSet.has(serverItem.id) && localTime > serverTime) {
      continue;
    }

    // Caso contrário, servidor vence quando é mais recente ou igual
    if (serverTime >= localTime) {
      const sameDeleted = (localItem.deleted_at || null) === (serverItem.deleted_at || null);
      const sameUpdated = localItem.updated_at === serverItem.updated_at;
      if (!sameDeleted || !sameUpdated) {
        changed = true;
      }
      byId.set(serverItem.id, serverItem);
      if (pendingSet.has(serverItem.id)) {
        pendingSet.delete(serverItem.id);
      }
    }
  }

  if (changed) {
    setWorkoutsRaw(Array.from(byId.values()));
  }
  writeJSON(KEYS.PENDING_IDS, Array.from(pendingSet));
  return { changed };
}

export function getLastSyncAt() {
  try {
    return localStorage.getItem(KEYS.LAST_SYNC_AT) || null;
  } catch {
    return null;
  }
}

export function setLastSyncAt(iso) {
  try {
    if (!iso) {
      localStorage.removeItem(KEYS.LAST_SYNC_AT);
    } else {
      localStorage.setItem(KEYS.LAST_SYNC_AT, iso);
    }
  } catch {
    // Sem efeito se storage estiver bloqueado
  }
}

export function getOwnerUserId() {
  try {
    return localStorage.getItem(KEYS.OWNER_USER_ID) || null;
  } catch {
    return null;
  }
}

export function getOwnerEmail() {
  try {
    return localStorage.getItem(KEYS.OWNER_EMAIL) || null;
  } catch {
    return null;
  }
}

export function setOwnerInfo(userId, email) {
  try {
    if (userId) {
      localStorage.setItem(KEYS.OWNER_USER_ID, userId);
    } else {
      localStorage.removeItem(KEYS.OWNER_USER_ID);
    }
    if (email) {
      localStorage.setItem(KEYS.OWNER_EMAIL, email);
    } else {
      localStorage.removeItem(KEYS.OWNER_EMAIL);
    }
  } catch {
    // Sem efeito
  }
}

export function getRememberedEmail() {
  try {
    return localStorage.getItem(KEYS.REMEMBERED_EMAIL) || '';
  } catch {
    return '';
  }
}

export function setRememberedEmail(email) {
  try {
    const clean = typeof email === 'string' ? email.trim() : '';
    if (clean) {
      localStorage.setItem(KEYS.REMEMBERED_EMAIL, clean);
    } else {
      localStorage.removeItem(KEYS.REMEMBERED_EMAIL);
    }
  } catch {
    // Sem efeito
  }
}

export function getCycleStartDate() {
  try {
    return localStorage.getItem(KEYS.CYCLE_START_DATE) || '';
  } catch {
    return '';
  }
}

export function setCycleStartDate(isoDate) {
  try {
    const clean = typeof isoDate === 'string' ? isoDate.trim().slice(0, 10) : '';
    if (clean) {
      localStorage.setItem(KEYS.CYCLE_START_DATE, clean);
    } else {
      localStorage.removeItem(KEYS.CYCLE_START_DATE);
    }
  } catch {
    // Sem efeito
  }
}

export function clearAllWorkoutData() {
  try {
    localStorage.removeItem(KEYS.WORKOUTS);
    localStorage.removeItem(KEYS.PENDING_IDS);
    localStorage.removeItem(KEYS.LAST_SYNC_AT);
    localStorage.removeItem(KEYS.OWNER_USER_ID);
    localStorage.removeItem(KEYS.OWNER_EMAIL);
    localStorage.removeItem(KEYS.DRAFT);
  } catch {
    // Sem efeito
  }
}

// Importa backup somando sem duplicar (por ID e por assinatura de conteúdo)
export function importWorkoutsMerge(sanitizedList) {
  const all = getWorkouts(true);
  const byId = new Map(all.map((w) => [w.id, w]));

  const signature = (w) => `${w.date}|${w.tpl}|${JSON.stringify(w.data)}`;
  const activeSignatures = new Set(
    all.filter((w) => !w.deleted_at).map((w) => signature(w))
  );

  let added = 0;
  let updated = 0;
  let skipped = 0;
  const nowIso = new Date().toISOString();

  for (const item of sanitizedList) {
    const existing = byId.get(item.id);
    if (existing) {
      const incomingTime = new Date(item.updated_at).getTime();
      const existingTime = new Date(existing.updated_at).getTime();
      if (incomingTime > existingTime || existing.deleted_at) {
        const merged = {
          ...item,
          deleted_at: null,
          updated_at: nowIso,
        };
        byId.set(item.id, merged);
        addPendingId(item.id);
        updated += 1;
      } else {
        skipped += 1;
      }
      continue;
    }

    const sig = signature(item);
    if (activeSignatures.has(sig)) {
      skipped += 1;
      continue;
    }

    const toInsert = {
      ...item,
      updated_at: nowIso,
      deleted_at: null,
    };
    byId.set(toInsert.id, toInsert);
    activeSignatures.add(sig);
    addPendingId(toInsert.id);
    added += 1;
  }

  setWorkoutsRaw(Array.from(byId.values()));
  return { added, updated, skipped };
}

export function exportBackupPayload() {
  return {
    app: 'Diário de Treino',
    version: 1,
    exportedAt: new Date().toISOString(),
    workouts: getWorkouts(false),
  };
}

// Rascunho do treino em andamento para não perder séries ao trocar de aba
export function getDraft() {
  return readJSON(KEYS.DRAFT, null);
}

export function saveDraft(draft) {
  writeJSON(KEYS.DRAFT, draft);
}

export function clearDraft() {
  try {
    localStorage.removeItem(KEYS.DRAFT);
  } catch {
    // Sem efeito
  }
}
