// Utilitários gerais, manipulação segura do DOM, datas e validação estrita

export const LIMITS = {
  MAX_WORKOUTS: 5000,
  MAX_EXERCISES: 40,
  MAX_SETS: 30,
  MAX_TEXT_LEN: 120,
  MAX_TPL_LEN: 20,
  MAX_KG: 2000,
  MAX_REPS: 10000,
  MAX_REST: 3600,
  MAX_IMPORT_BYTES: 5 * 1024 * 1024, // 5 MB
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function generateUUID() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  // Fallback usando getRandomValues
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

// Criação segura de elementos DOM usando sempre textContent (nunca innerHTML)
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  if (props && typeof props === 'object') {
    for (const [key, val] of Object.entries(props)) {
      if (val === null || val === undefined || val === false) continue;
      if (key === 'className') {
        node.className = String(val);
      } else if (key === 'text') {
        node.textContent = String(val);
      } else if (key === 'dataset' && typeof val === 'object') {
        for (const [dk, dv] of Object.entries(val)) {
          if (dv !== undefined && dv !== null) node.dataset[dk] = String(dv);
        }
      } else if (key.startsWith('on') && typeof val === 'function') {
        node.addEventListener(key.slice(2).toLowerCase(), val);
      } else if (key === 'value' && ('value' in node)) {
        node.value = String(val);
      } else if (key === 'disabled' || key === 'checked' || key === 'selected' || key === 'required') {
        node[key] = Boolean(val);
      } else {
        node.setAttribute(key, String(val));
      }
    }
  }
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    if (child instanceof Node) {
      node.appendChild(child);
    } else {
      node.appendChild(document.createTextNode(String(child)));
    }
  }
  return node;
}

export function clearEl(node) {
  while (node.firstChild) {
    node.removeChild(node.firstChild);
  }
}

export function svgEl(tag, attrs = {}, ...children) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v !== null && v !== undefined) node.setAttribute(k, String(v));
  }
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined) continue;
    if (child instanceof Node) {
      node.appendChild(child);
    } else {
      node.appendChild(document.createTextNode(String(child)));
    }
  }
  return node;
}

// Datas no fuso local para evitar desvios de UTC
export function dateToLocalISO(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function todayISO() {
  return dateToLocalISO(new Date());
}

export function parseISODateLocal(isoDate) {
  if (!isValidDateString(isoDate)) return null;
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function formatDateBR(isoDate) {
  const dt = parseISODateLocal(isoDate);
  if (!dt) return '—';
  const d = String(dt.getDate()).padStart(2, '0');
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const y = dt.getFullYear();
  return `${d}/${m}/${y}`;
}

export function formatShortDateBR(isoDate) {
  const dt = parseISODateLocal(isoDate);
  if (!dt) return '—';
  const d = String(dt.getDate()).padStart(2, '0');
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  return `${d}/${m}`;
}

const WEEKDAYS_PT = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

export function formatWeekdayBR(isoDate) {
  const dt = parseISODateLocal(isoDate);
  if (!dt) return '';
  return WEEKDAYS_PT[dt.getDay()];
}

export function getMondayOfCurrentWeekISO(refDate = new Date()) {
  const dt = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate());
  const day = dt.getDay(); // 0=dom, 1=seg...
  const diffToMonday = day === 0 ? -6 : 1 - day;
  dt.setDate(dt.getDate() + diffToMonday);
  return dateToLocalISO(dt);
}

export function daysSinceDate(isoDate, refDate = new Date()) {
  const dt = parseISODateLocal(isoDate);
  if (!dt) return null;
  const today = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate());
  const diffMs = today.getTime() - dt.getTime();
  return Math.max(0, Math.round(diffMs / 86400000));
}

export function formatNumberBR(num) {
  if (typeof num !== 'number' || !Number.isFinite(num)) return '0';
  const rounded = Math.round(num * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded).replace('.', ',');
}

export function parseWeightInput(raw) {
  if (raw === '' || raw === null || raw === undefined) return 0;
  const normalized = String(raw).trim().replace(',', '.');
  const val = Number(normalized);
  if (!Number.isFinite(val) || val < 0) return 0;
  return Math.min(LIMITS.MAX_KG, Math.round(val * 100) / 100);
}

export function parseRepsInput(raw) {
  if (raw === '' || raw === null || raw === undefined) return 0;
  const normalized = String(raw).trim().replace(',', '.');
  const val = Number(normalized);
  if (!Number.isFinite(val) || val < 0) return 0;
  return Math.min(LIMITS.MAX_REPS, Math.round(val));
}

export function isValidUUID(val) {
  return typeof val === 'string' && UUID_REGEX.test(val.trim());
}

export function isValidDateString(val) {
  if (typeof val !== 'string' || !DATE_REGEX.test(val)) return false;
  const [y, m, d] = val.split('-').map(Number);
  if (y < 1970 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

export function sanitizeText(val, maxLen = LIMITS.MAX_TEXT_LEN) {
  if (typeof val !== 'string') return '';
  return val.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, maxLen);
}

function sanitizeISO(val, fallback = null) {
  if (val === null || val === undefined || val === '') return fallback;
  const dt = new Date(val);
  if (Number.isNaN(dt.getTime())) return fallback;
  return dt.toISOString();
}

// Valida e sanitiza um treino vindo do servidor ou de backup importado
export function validateAndSanitizeWorkout(raw, { allowGenerateId = false } = {}) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Formato de treino inválido.');
  }

  let id = typeof raw.id === 'string' ? raw.id.trim().toLowerCase() : '';
  if (!isValidUUID(id)) {
    if (allowGenerateId) {
      id = generateUUID();
    } else {
      throw new Error('Identificador do treino inválido.');
    }
  }

  const date = typeof raw.date === 'string' ? raw.date.trim().slice(0, 10) : '';
  if (!isValidDateString(date)) {
    throw new Error('Data do treino inválida.');
  }

  const tpl = sanitizeText(String(raw.tpl || 'Livre'), LIMITS.MAX_TPL_LEN) || 'Livre';
  const rawExercises = Array.isArray(raw.data) ? raw.data : [];

  if (rawExercises.length > LIMITS.MAX_EXERCISES) {
    throw new Error(`Limite excedido: máximo de ${LIMITS.MAX_EXERCISES} exercícios por treino.`);
  }

  const exercises = [];
  for (const rawEx of rawExercises) {
    if (!rawEx || typeof rawEx !== 'object') continue;
    const name = sanitizeText(String(rawEx.name || ''), LIMITS.MAX_TEXT_LEN);
    if (!name) continue;

    const target = sanitizeText(String(rawEx.target || ''), LIMITS.MAX_TEXT_LEN);
    const restNum = Number(rawEx.rest);
    const rest = Number.isFinite(restNum)
      ? Math.max(0, Math.min(LIMITS.MAX_REST, Math.round(restNum)))
      : 60;
    const isTime = Boolean(rawEx.isTime);

    const rawSets = Array.isArray(rawEx.sets) ? rawEx.sets : [];
    if (rawSets.length > LIMITS.MAX_SETS) {
      throw new Error(`Limite excedido: máximo de ${LIMITS.MAX_SETS} séries por exercício.`);
    }

    const sets = [];
    for (const rawSet of rawSets) {
      if (!rawSet || typeof rawSet !== 'object') continue;
      const kg = parseWeightInput(rawSet.kg);
      const reps = parseRepsInput(rawSet.reps);
      if (kg === 0 && reps === 0) continue;
      sets.push({
        kg,
        reps,
        done: rawSet.done !== false,
      });
    }

    if (sets.length > 0) {
      exercises.push({ name, target, rest, isTime, sets });
    }
  }

  const nowIso = new Date().toISOString();
  const created_at = sanitizeISO(raw.created_at, nowIso);
  const updated_at = sanitizeISO(raw.updated_at, created_at);
  const deleted_at = sanitizeISO(raw.deleted_at, null);

  // Treinos ativos precisam ter ao menos um exercício preenchido; excluídos podem ter data vazia
  if (!deleted_at && exercises.length === 0) {
    throw new Error('Treino sem exercícios ou séries válidas.');
  }

  return {
    id,
    date,
    tpl,
    data: exercises,
    created_at,
    updated_at,
    deleted_at,
  };
}

// Valida e sanitiza um arquivo/texto de backup JSON completo
export function validateAndSanitizeBackup(jsonText) {
  if (typeof jsonText !== 'string' || !jsonText.trim()) {
    throw new Error('Cole o conteúdo do backup ou selecione um arquivo.');
  }
  if (jsonText.length > LIMITS.MAX_IMPORT_BYTES) {
    throw new Error('O arquivo de backup é muito grande.');
  }

  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('O texto informado não é um JSON válido.');
  }

  const list = Array.isArray(parsed)
    ? parsed
    : (parsed && typeof parsed === 'object' && Array.isArray(parsed.workouts) ? parsed.workouts : null);

  if (!list) {
    throw new Error('Estrutura de backup não reconhecida.');
  }
  if (list.length > LIMITS.MAX_WORKOUTS) {
    throw new Error(`O backup excede o limite de ${LIMITS.MAX_WORKOUTS} treinos.`);
  }

  const sanitized = [];
  for (const item of list) {
    const clean = validateAndSanitizeWorkout(item, { allowGenerateId: true });
    if (!clean.deleted_at) {
      sanitized.push(clean);
    }
  }

  if (sanitized.length === 0 && list.length > 0) {
    throw new Error('Nenhum treino válido foi encontrado no backup.');
  }

  return sanitized;
}

// Traduz erros de autenticação para mensagens simples em português sem expor detalhes técnicos
export function translateAuthError(error) {
  const msg = String(error?.message || '').toLowerCase();
  if (!msg) return 'Não foi possível concluir a autenticação. Tente novamente.';
  if (msg.includes('invalid login credentials') || msg.includes('invalid_credentials')) {
    return 'E-mail ou senha incorretos.';
  }
  if (msg.includes('email not confirmed')) {
    return 'Confirme seu e-mail antes de entrar. Verifique sua caixa de entrada.';
  }
  if (msg.includes('user already registered') || msg.includes('already been registered')) {
    return 'Já existe uma conta cadastrada com este e-mail.';
  }
  if (msg.includes('password should be at least') || msg.includes('weak password')) {
    return 'A senha deve ter pelo menos 6 caracteres.';
  }
  if (msg.includes('unable to validate email') || msg.includes('invalid email')) {
    return 'Informe um endereço de e-mail válido.';
  }
  if (msg.includes('rate limit') || msg.includes('too many requests')) {
    return 'Muitas tentativas seguidas. Aguarde alguns instantes e tente novamente.';
  }
  if (msg.includes('network') || msg.includes('fetch') || msg.includes('failed to fetch')) {
    return 'Sem conexão com a internet no momento.';
  }
  if (msg.includes('expired') || msg.includes('refresh_token') || msg.includes('session')) {
    return 'Sua sessão expirou. Entre novamente para continuar sincronizando.';
  }
  return 'Não foi possível concluir a solicitação. Tente novamente.';
}

export function translateSyncError(error) {
  const msg = String(error?.message || '').toLowerCase();
  if (msg.includes('network') || msg.includes('fetch') || msg.includes('offline')) {
    return 'Sem conexão com a internet.';
  }
  if (msg.includes('jwt') || msg.includes('token') || msg.includes('unauthorized') || error?.status === 401) {
    return 'Sua sessão expirou. Entre novamente na aba Backup.';
  }
  return 'Erro ao sincronizar. Tente novamente.';
}
