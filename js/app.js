// Controlador principal do Diário de Treino

import {
  buildFormExercisesFromTemplate,
  buildFormExercisesFromSavedWorkout,
  computeCycleWeek,
  getCycleStartDateForWeek,
  getDefaultTemplateForDate,
  getAllExerciseNames,
} from './data.js';
import {
  getWorkouts,
  getWorkoutById,
  saveWorkoutLocal,
  softDeleteWorkoutLocal,
  markAllActiveWorkoutsPending,
  getOwnerUserId,
  getOwnerEmail,
  setOwnerInfo,
  getRememberedEmail,
  setRememberedEmail,
  getCycleStartDate,
  setCycleStartDate,
  clearAllWorkoutData,
  importWorkoutsMerge,
  exportBackupPayload,
  getDraft,
  saveDraft,
  clearDraft,
} from './storage.js';
import {
  isSupabaseConfigured,
  setSyncCallbacks,
  syncNow,
  subscribeRealtime,
  unsubscribeRealtime,
  setOfflineOrLocalStatus,
  getSyncState,
} from './sync.js';
import {
  initAuth,
  getCurrentUser,
  signInWithEmail,
  signUpWithEmail,
  sendPasswordReset,
  updateUserPassword,
  signOutUser,
} from './auth.js';
import {
  renderHeader,
  renderTrainView,
  renderHistoryView,
  renderEvolutionView,
  renderBackupView,
  renderRestTimer,
  renderAuthModal,
  renderAddExerciseModal,
  renderChoiceModal,
} from './views.js';
import {
  generateUUID,
  todayISO,
  getMondayOfCurrentWeekISO,
  parseWeightInput,
  parseRepsInput,
  validateAndSanitizeBackup,
  sanitizeText,
  LIMITS,
} from './utils.js';

const dom = {
  header: document.getElementById('app-header'),
  main: document.getElementById('app-main'),
  navButtons: Array.from(document.querySelectorAll('.bottom-nav-btn')),
  timerHost: document.getElementById('rest-timer-host'),
  authModalHost: document.getElementById('auth-modal-host'),
  addExModalHost: document.getElementById('add-exercise-modal-host'),
  choiceModalHost: document.getElementById('choice-modal-host'),
  toastHost: document.getElementById('toast-host'),
};

function hasFilledSets(exercises) {
  if (!Array.isArray(exercises)) return false;
  return exercises.some((ex) =>
    Array.isArray(ex?.sets) &&
    ex.sets.some(
      (s) =>
        Boolean(s?.done) ||
        String(s?.kg ?? '').trim() !== '' ||
        String(s?.reps ?? '').trim() !== ''
    )
  );
}

let savedCycleStart = getCycleStartDate();
if (!savedCycleStart) {
  savedCycleStart = getMondayOfCurrentWeekISO();
  setCycleStartDate(savedCycleStart);
}
const suggestedWeek = computeCycleWeek(savedCycleStart);

const initialTpl = getDefaultTemplateForDate(new Date());
const savedDraft = getDraft();
const draftHasProgress = hasFilledSets(savedDraft?.exercises);
const draftEditingWorkout = savedDraft?.editingWorkout?.id ? savedDraft.editingWorkout : null;
const resumeDraft = draftHasProgress || Boolean(draftEditingWorkout);

const initialSelectedTpl = resumeDraft && savedDraft?.tpl ? savedDraft.tpl : initialTpl;
const initialWeek =
  resumeDraft && [1, 2, 3, 4].includes(Number(savedDraft?.week))
    ? Number(savedDraft.week)
    : suggestedWeek;

const appState = {
  activeTab: 'treinar',
  selectedTpl: initialSelectedTpl,
  selectedWeek: initialWeek,
  selectedDate: resumeDraft && savedDraft?.date ? savedDraft.date : todayISO(),
  editingWorkout: draftEditingWorkout,
  exercises:
    resumeDraft && Array.isArray(savedDraft?.exercises) && savedDraft.exercises.length > 0
      ? savedDraft.exercises
      : buildFormExercisesFromTemplate(initialSelectedTpl, initialWeek),
  workouts: getWorkouts(false),
  confirmDeleteId: null,
  confirmDeleteTimeout: null,
  selectedEvoExercise: '',
  selectedEvoMetric: 'max',
  user: null,
  syncState: getSyncState(),
  authModal: {
    open: false,
    mode: 'signin',
    loading: false,
    errorMsg: '',
    infoMsg: '',
    rememberedEmail: '',
    rememberEmail: true,
  },
  addExModal: {
    open: false,
  },
  choiceModal: {
    open: false,
    title: '',
    message: '',
    buttons: [],
  },
  restTimer: {
    active: false,
    exerciseName: '',
    totalSeconds: 0,
    remainingSeconds: 0,
    endTimeMs: 0,
    intervalId: null,
    finishedNotified: false,
  },
};

let toastTimer = null;
function showToast(message, variant = 'info') {
  if (!dom.toastHost) return;
  dom.toastHost.textContent = message;
  dom.toastHost.className = `toast-banner toast-banner--${variant} is-visible`;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    dom.toastHost.classList.remove('is-visible');
  }, 3600);
}

function persistDraft() {
  saveDraft({
    tpl: appState.selectedTpl,
    week: appState.selectedWeek,
    date: appState.selectedDate,
    editingWorkout: appState.editingWorkout,
    exercises: appState.exercises,
  });
}

function refreshWorkoutsFromStorage() {
  appState.workouts = getWorkouts(false);
}

function renderAll() {
  renderHeader(dom.header, {
    workouts: appState.workouts,
    syncState: appState.syncState,
    user: appState.user,
    onRetrySync: () => syncNow({ user: appState.user }),
    onOpenAuth: () => openAuthModal('signin'),
  });

  for (const btn of dom.navButtons) {
    const isActive = btn.dataset.tab === appState.activeTab;
    btn.classList.toggle('is-active', isActive);
    btn.setAttribute('aria-current', isActive ? 'page' : 'false');
  }

  renderMainTab();
}

function renderMainTab() {
  if (appState.activeTab === 'treinar') {
    renderTrainView(
      dom.main,
      {
        selectedTpl: appState.selectedTpl,
        selectedWeek: appState.selectedWeek,
        selectedDate: appState.selectedDate,
        editingWorkout: appState.editingWorkout,
        exercises: appState.exercises,
        workouts: appState.workouts,
      },
      {
        onSelectTemplate: handleSelectTemplate,
        onSelectWeek: handleSelectWeek,
        onCancelEdit: handleCancelEdit,
        onChangeDate: (val) => {
          appState.selectedDate = val || todayISO();
          persistDraft();
        },
        onUpdateSetField: (exIdx, setIdx, field, val) => {
          if (!appState.exercises[exIdx]?.sets[setIdx]) return;
          appState.exercises[exIdx].sets[setIdx][field] = val;
          persistDraft();
        },
        onToggleSetDone: handleToggleSetDone,
        onAddSet: handleAddSet,
        onRemoveSet: handleRemoveSet,
        onRemoveExercise: handleRemoveExercise,
        onOpenAddExercise: () => {
          appState.addExModal.open = true;
          renderAddExerciseModalView();
        },
        onSaveWorkout: handleSaveWorkout,
      }
    );
  } else if (appState.activeTab === 'historico') {
    renderHistoryView(
      dom.main,
      {
        workouts: appState.workouts,
        confirmDeleteId: appState.confirmDeleteId,
      },
      {
        onGoToTrain: () => switchTab('treinar'),
        onRequestEdit: handleRequestEdit,
        onRequestDelete: handleRequestDelete,
      }
    );
  } else if (appState.activeTab === 'evolucao') {
    const allNames = getAllExerciseNames(appState.workouts);
    if (!appState.selectedEvoExercise || !allNames.includes(appState.selectedEvoExercise)) {
      appState.selectedEvoExercise = allNames[0] || '';
    }
    renderEvolutionView(
      dom.main,
      {
        workouts: appState.workouts,
        selectedExercise: appState.selectedEvoExercise,
        selectedMetric: appState.selectedEvoMetric,
      },
      {
        onSelectExercise: (name) => {
          appState.selectedEvoExercise = name;
          renderMainTab();
        },
        onSelectMetric: (metric) => {
          appState.selectedEvoMetric = metric === 'volume' ? 'volume' : 'max';
          renderMainTab();
        },
      }
    );
  } else if (appState.activeTab === 'backup') {
    const backupJson = JSON.stringify(exportBackupPayload(), null, 2);
    renderBackupView(
      dom.main,
      {
        user: appState.user,
        syncState: appState.syncState,
        backupJson,
        isConfigured: isSupabaseConfigured(),
      },
      {
        onOpenAuth: () => openAuthModal('signin'),
        onManualSync: () => syncNow({ user: appState.user }),
        onRequestSignOut: handleRequestSignOut,
        onCopyBackup: handleCopyBackup,
        onDownloadBackup: handleDownloadBackup,
        onImportText: handleImportBackupText,
        onImportFile: handleImportBackupFile,
      }
    );
  }
}

function switchTab(tabName) {
  appState.activeTab = tabName;
  appState.confirmDeleteId = null;
  renderAll();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

// --- Ações da aba Treinar ---
function handleSelectTemplate(tplId) {
  if (appState.editingWorkout) return;
  appState.selectedTpl = tplId;
  appState.exercises = buildFormExercisesFromTemplate(tplId, appState.selectedWeek);
  persistDraft();
  renderMainTab();
}

function handleSelectWeek(week) {
  if (appState.editingWorkout) return;
  const weekNum = [1, 2, 3, 4].includes(Number(week)) ? Number(week) : 1;
  appState.selectedWeek = weekNum;
  setCycleStartDate(getCycleStartDateForWeek(weekNum));

  if (!hasFilledSets(appState.exercises)) {
    appState.exercises = buildFormExercisesFromTemplate(appState.selectedTpl, weekNum);
  } else {
    const updatedTplExercises = buildFormExercisesFromTemplate(appState.selectedTpl, weekNum);
    const byName = new Map(updatedTplExercises.map((ex) => [ex.name.trim().toLowerCase(), ex]));
    appState.exercises = appState.exercises.map((ex) => {
      const tplEx = byName.get(String(ex.name || '').trim().toLowerCase());
      if (!tplEx) return ex;
      return {
        ...ex,
        target: tplEx.target,
        rest: tplEx.rest,
        effort: tplEx.effort,
        tip: tplEx.tip,
        alt: tplEx.alt,
      };
    });
  }

  persistDraft();
  renderMainTab();
}

function handleToggleSetDone(exIdx, setIdx) {
  const ex = appState.exercises[exIdx];
  const setObj = ex?.sets[setIdx];
  if (!setObj) return;

  setObj.done = !setObj.done;
  persistDraft();
  renderMainTab();

  if (setObj.done && ex.rest > 0) {
    startRestTimer(ex.name, ex.rest);
  }
}

function handleAddSet(exIdx) {
  const ex = appState.exercises[exIdx];
  if (!ex) return;
  if (ex.sets.length >= LIMITS.MAX_SETS) {
    showToast(`Máximo de ${LIMITS.MAX_SETS} séries por exercício.`, 'error');
    return;
  }
  const prev = ex.sets[ex.sets.length - 1];
  ex.sets.push({
    kg: prev ? prev.kg : '',
    reps: prev ? prev.reps : '',
    done: false,
  });
  persistDraft();
  renderMainTab();
}

function handleRemoveSet(exIdx, setIdx) {
  const ex = appState.exercises[exIdx];
  if (!ex) return;
  if (ex.sets.length <= 1) {
    ex.sets[0] = { kg: '', reps: '', done: false };
  } else {
    ex.sets.splice(setIdx, 1);
  }
  persistDraft();
  renderMainTab();
}

function handleRemoveExercise(exIdx) {
  appState.exercises.splice(exIdx, 1);
  persistDraft();
  renderMainTab();
}

function handleAddNewExercise({ name, setsCount, repsLabel, rest, isTime }) {
  if (appState.exercises.length >= LIMITS.MAX_EXERCISES) {
    showToast(`Máximo de ${LIMITS.MAX_EXERCISES} exercícios por treino.`, 'error');
    return;
  }
  appState.exercises.push({
    name: sanitizeText(name, LIMITS.MAX_TEXT_LEN),
    target: `${setsCount} × ${sanitizeText(repsLabel, 60)}`,
    rest,
    isTime,
    sets: Array.from({ length: setsCount }, () => ({ kg: '', reps: '', done: false })),
  });
  appState.addExModal.open = false;
  persistDraft();
  renderAddExerciseModalView();
  renderMainTab();
}

function handleSaveWorkout() {
  const filledExercises = [];

  for (const ex of appState.exercises) {
    const filledSets = [];
    for (const s of ex.sets) {
      const kg = parseWeightInput(s.kg);
      const reps = parseRepsInput(s.reps);
      if (kg === 0 && reps === 0) continue;
      filledSets.push({
        kg,
        reps,
        done: Boolean(s.done) || kg > 0 || reps > 0,
      });
    }
    if (filledSets.length > 0) {
      filledExercises.push({
        name: ex.name,
        target: ex.target || '',
        rest: Number(ex.rest) || 0,
        isTime: Boolean(ex.isTime),
        sets: filledSets,
      });
    }
  }

  if (filledExercises.length === 0) {
    showToast('Preencha ao menos uma série (carga ou repetições) para salvar.', 'error');
    return;
  }

  const nowIso = new Date().toISOString();
  const isEditing = Boolean(appState.editingWorkout);
  const workout = {
    id: isEditing ? appState.editingWorkout.id : generateUUID(),
    date: appState.selectedDate || todayISO(),
    tpl: appState.selectedTpl || 'Livre',
    data: filledExercises,
    created_at: isEditing ? appState.editingWorkout.created_at : nowIso,
    updated_at: nowIso,
    deleted_at: null,
  };

  try {
    saveWorkoutLocal(workout, { markPending: true });
    clearDraft();
    stopRestTimer();
    appState.editingWorkout = null;
    if (isEditing) {
      appState.selectedTpl = getDefaultTemplateForDate(new Date());
      appState.selectedWeek = computeCycleWeek(getCycleStartDate() || getMondayOfCurrentWeekISO());
      appState.activeTab = 'historico';
    }
    appState.exercises = buildFormExercisesFromTemplate(appState.selectedTpl, appState.selectedWeek);
    appState.selectedDate = todayISO();
    refreshWorkoutsFromStorage();
    renderAll();
    showToast(isEditing ? 'Treino atualizado com sucesso!' : 'Treino salvo com sucesso!', 'success');

    if (appState.user) {
      syncNow({ user: appState.user });
    }
  } catch (err) {
    showToast(err.message || 'Não foi possível salvar o treino.', 'error');
  }
}

// --- Cronômetro de descanso ---
function playFinishFeedback() {
  if (typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate([220, 100, 220, 100, 320]);
    } catch {
      // Sem efeito
    }
  }
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  } catch {
    // Sem efeito se bloqueado pelo navegador
  }
}

function startRestTimer(exerciseName, seconds) {
  stopRestTimer();
  const endTimeMs = Date.now() + seconds * 1000;
  appState.restTimer = {
    active: true,
    exerciseName,
    totalSeconds: seconds,
    remainingSeconds: seconds,
    endTimeMs,
    finishedNotified: false,
    intervalId: setInterval(tickRestTimer, 250),
  };
  renderRestTimerView();
}

function tickRestTimer() {
  const t = appState.restTimer;
  if (!t.active) return;

  const remaining = Math.max(0, Math.ceil((t.endTimeMs - Date.now()) / 1000));
  if (remaining !== t.remainingSeconds) {
    t.remainingSeconds = remaining;
    if (remaining === 0 && !t.finishedNotified) {
      t.finishedNotified = true;
      playFinishFeedback();
    }
    renderRestTimerView();
  }
}

function addRestTimer15s() {
  const t = appState.restTimer;
  if (!t.active) return;
  const base = Math.max(Date.now(), t.endTimeMs);
  t.endTimeMs = base + 15000;
  t.totalSeconds = Math.max(t.totalSeconds, Math.ceil((t.endTimeMs - Date.now()) / 1000));
  t.remainingSeconds = Math.ceil((t.endTimeMs - Date.now()) / 1000);
  t.finishedNotified = false;
  renderRestTimerView();
}

function stopRestTimer() {
  if (appState.restTimer.intervalId) {
    clearInterval(appState.restTimer.intervalId);
  }
  appState.restTimer = {
    active: false,
    exerciseName: '',
    totalSeconds: 0,
    remainingSeconds: 0,
    endTimeMs: 0,
    intervalId: null,
    finishedNotified: false,
  };
  renderRestTimerView();
}

function renderRestTimerView() {
  renderRestTimer(dom.timerHost, appState.restTimer, {
    onAdd15s: addRestTimer15s,
    onClose: stopRestTimer,
  });
}

// --- Histórico (edição e exclusão com confirmação em dois toques) ---
function loadWorkoutForEdit(workout) {
  stopRestTimer();
  appState.editingWorkout = {
    id: workout.id,
    created_at: workout.created_at,
    date: workout.date,
  };
  appState.selectedTpl = workout.tpl || 'Livre';
  appState.selectedDate = workout.date || todayISO();
  appState.exercises = buildFormExercisesFromSavedWorkout(workout.data);
  persistDraft();
  switchTab('treinar');
}

function handleRequestEdit(workoutId) {
  const workout = getWorkoutById(workoutId);
  if (!workout || workout.deleted_at) {
    showToast('Treino não encontrado para edição.', 'error');
    return;
  }

  if (!appState.editingWorkout && hasFilledSets(appState.exercises)) {
    openChoiceModal({
      title: 'Treino em andamento',
      message: 'Você já preencheu séries na aba Treinar. Deseja substituí-las para editar este treino salvo?',
      buttons: [
        {
          label: 'Editar treino salvo',
          variant: 'btn-primary',
          onClick: () => {
            closeChoiceModal();
            loadWorkoutForEdit(workout);
          },
        },
        {
          label: 'Cancelar',
          variant: 'btn-secondary',
          onClick: closeChoiceModal,
        },
      ],
    });
    return;
  }

  loadWorkoutForEdit(workout);
}

function handleCancelEdit() {
  if (!appState.editingWorkout) return;
  appState.editingWorkout = null;
  clearDraft();
  stopRestTimer();
  appState.selectedTpl = getDefaultTemplateForDate(new Date());
  appState.selectedWeek = computeCycleWeek(getCycleStartDate() || getMondayOfCurrentWeekISO());
  appState.selectedDate = todayISO();
  appState.exercises = buildFormExercisesFromTemplate(appState.selectedTpl, appState.selectedWeek);
  switchTab('historico');
  showToast('Edição cancelada.', 'info');
}

function handleRequestDelete(workoutId) {
  if (appState.confirmDeleteId !== workoutId) {
    appState.confirmDeleteId = workoutId;
    if (appState.confirmDeleteTimeout) clearTimeout(appState.confirmDeleteTimeout);
    appState.confirmDeleteTimeout = setTimeout(() => {
      appState.confirmDeleteId = null;
      if (appState.activeTab === 'historico') renderMainTab();
    }, 4000);
    renderMainTab();
    return;
  }

  if (appState.confirmDeleteTimeout) clearTimeout(appState.confirmDeleteTimeout);
  appState.confirmDeleteId = null;
  softDeleteWorkoutLocal(workoutId, { markPending: true });
  if (appState.editingWorkout?.id === workoutId) {
    appState.editingWorkout = null;
    clearDraft();
    appState.exercises = buildFormExercisesFromTemplate(appState.selectedTpl, appState.selectedWeek);
  }
  refreshWorkoutsFromStorage();
  renderAll();
  showToast('Treino apagado.', 'info');

  if (appState.user) {
    syncNow({ user: appState.user });
  }
}

// --- Backup ---
async function handleCopyBackup(textareaEl) {
  const text = JSON.stringify(exportBackupPayload(), null, 2);
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      textareaEl.select();
      document.execCommand('copy');
    }
    showToast('Backup JSON copiado!', 'success');
  } catch {
    showToast('Não foi possível copiar automaticamente. Selecione e copie o texto.', 'error');
  }
}

function handleDownloadBackup() {
  const text = JSON.stringify(exportBackupPayload(), null, 2);
  const blob = new Blob([text], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `diario-de-treino-${todayISO()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast('Arquivo de backup baixado.', 'success');
}

function handleImportBackupText(text, onSuccessClear) {
  try {
    const sanitized = validateAndSanitizeBackup(text);
    const { added, updated, skipped } = importWorkoutsMerge(sanitized);
    refreshWorkoutsFromStorage();
    if (onSuccessClear) onSuccessClear();
    renderAll();
    showToast(
      `Importação concluída: ${added} novos, ${updated} atualizados, ${skipped} já existentes.`,
      'success'
    );
    if (appState.user && (added > 0 || updated > 0)) {
      syncNow({ user: appState.user });
    }
  } catch (err) {
    showToast(err.message || 'Erro ao importar o backup.', 'error');
  }
}

function handleImportBackupFile(file, onDone) {
  if (file.size > LIMITS.MAX_IMPORT_BYTES) {
    showToast('O arquivo selecionado é muito grande.', 'error');
    if (onDone) onDone();
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    handleImportBackupText(String(reader.result || ''), null);
    if (onDone) onDone();
  };
  reader.onerror = () => {
    showToast('Não foi possível ler o arquivo selecionado.', 'error');
    if (onDone) onDone();
  };
  reader.readAsText(file);
}

// --- Modais ---
function openAuthModal(mode = 'signin') {
  const savedEmail = getRememberedEmail() || getOwnerEmail() || '';
  appState.authModal = {
    open: true,
    mode,
    loading: false,
    errorMsg: '',
    infoMsg: '',
    rememberedEmail: savedEmail,
    rememberEmail: true,
  };
  renderAuthModalView();
}

function closeAuthModal() {
  appState.authModal.open = false;
  renderAuthModalView();
}

function renderAuthModalView() {
  renderAuthModal(dom.authModalHost, appState.authModal, {
    onClose: closeAuthModal,
    onChangeMode: (newMode) => {
      appState.authModal.mode = newMode;
      appState.authModal.errorMsg = '';
      appState.authModal.infoMsg = '';
      renderAuthModalView();
    },
    onSubmit: handleAuthSubmit,
  });
}

function renderAddExerciseModalView() {
  renderAddExerciseModal(dom.addExModalHost, appState.addExModal, {
    onClose: () => {
      appState.addExModal.open = false;
      renderAddExerciseModalView();
    },
    onConfirm: handleAddNewExercise,
  });
}

function openChoiceModal({ title, message, buttons }) {
  appState.choiceModal = { open: true, title, message, buttons };
  renderChoiceModal(dom.choiceModalHost, appState.choiceModal);
}

function closeChoiceModal() {
  appState.choiceModal.open = false;
  renderChoiceModal(dom.choiceModalHost, appState.choiceModal);
}

async function handleAuthSubmit({ mode, email, password, confirmPassword, rememberEmail = true }) {
  appState.authModal.errorMsg = '';
  appState.authModal.infoMsg = '';
  if (mode !== 'recovery') {
    appState.authModal.rememberedEmail = email.trim();
    appState.authModal.rememberEmail = Boolean(rememberEmail);
  }

  if (mode !== 'recovery' && !email.trim()) {
    appState.authModal.errorMsg = 'Informe seu e-mail.';
    renderAuthModalView();
    return;
  }

  if ((mode === 'signin' || mode === 'signup' || mode === 'recovery') && password.length < 6) {
    appState.authModal.errorMsg = 'A senha deve ter pelo menos 6 caracteres.';
    renderAuthModalView();
    return;
  }

  if ((mode === 'signup' || mode === 'recovery') && password !== confirmPassword) {
    appState.authModal.errorMsg = 'As senhas não coincidem.';
    renderAuthModalView();
    return;
  }

  appState.authModal.loading = true;
  renderAuthModalView();

  try {
    if (mode === 'signin') {
      await signInWithEmail(email, password);
      setRememberedEmail(rememberEmail ? email : '');
      closeAuthModal();
      showToast('Login realizado com sucesso!', 'success');
    } else if (mode === 'signup') {
      const data = await signUpWithEmail(email, password);
      setRememberedEmail(rememberEmail ? email : '');
      if (data?.session) {
        closeAuthModal();
        showToast('Conta criada e conectada!', 'success');
      } else {
        appState.authModal.loading = false;
        appState.authModal.infoMsg =
          'Conta criada! Confira seu e-mail para confirmar o cadastro antes de entrar.';
        renderAuthModalView();
      }
    } else if (mode === 'reset') {
      await sendPasswordReset(email);
      setRememberedEmail(rememberEmail ? email : '');
      appState.authModal.loading = false;
      appState.authModal.infoMsg =
        'Enviamos um link de recuperação para o seu e-mail, se a conta existir.';
      renderAuthModalView();
    } else if (mode === 'recovery') {
      await updateUserPassword(password);
      closeAuthModal();
      showToast('Senha atualizada com sucesso!', 'success');
    }
  } catch (err) {
    appState.authModal.loading = false;
    appState.authModal.errorMsg = err.message || 'Erro ao autenticar.';
    renderAuthModalView();
  }
}

// Lógica de isolamento entre contas e envio de treinos locais no primeiro login
async function handleUserAuthenticated(user) {
  const prevOwnerId = getOwnerUserId();
  const localActive = getWorkouts(false);

  // Conta diferente da que estava salva neste aparelho -> nunca misturar dados!
  if (prevOwnerId && prevOwnerId !== user.id) {
    clearAllWorkoutData();
    setOwnerInfo(user.id, user.email || '');
    refreshWorkoutsFromStorage();
    renderAll();
    await subscribeRealtime(user.id);
    await syncNow({ user });
    return;
  }

  // Primeiro login neste aparelho quando já existem treinos criados localmente sem conta
  if (!prevOwnerId && localActive.length > 0) {
    openChoiceModal({
      title: 'Treinos encontrados neste aparelho',
      message: `Você já tem ${localActive.length} ${
        localActive.length === 1 ? 'treino salvo' : 'treinos salvos'
      } localmente. Enviar os treinos deste aparelho para a nuvem?`,
      buttons: [
        {
          label: 'Enviar e mesclar com a nuvem',
          variant: 'btn-primary',
          onClick: async () => {
            closeChoiceModal();
            markAllActiveWorkoutsPending();
            setOwnerInfo(user.id, user.email || '');
            await subscribeRealtime(user.id);
            await syncNow({ user });
          },
        },
        {
          label: 'Usar apenas os treinos da nuvem',
          variant: 'btn-secondary',
          onClick: async () => {
            closeChoiceModal();
            clearAllWorkoutData();
            setOwnerInfo(user.id, user.email || '');
            refreshWorkoutsFromStorage();
            renderAll();
            await subscribeRealtime(user.id);
            await syncNow({ user });
          },
        },
      ],
    });
    return;
  }

  // Mesma conta ou aparelho vazio
  setOwnerInfo(user.id, user.email || '');
  await subscribeRealtime(user.id);
  await syncNow({ user });
}

function handleRequestSignOut() {
  openChoiceModal({
    title: 'Sair da conta',
    message: 'Deseja manter uma cópia dos seus treinos neste aparelho ou apagar os dados locais?',
    buttons: [
      {
        label: 'Manter dados locais',
        variant: 'btn-secondary',
        onClick: async () => {
          closeChoiceModal();
          await unsubscribeRealtime();
          await signOutUser();
          showToast('Você saiu da conta. Seus treinos locais foram mantidos.', 'info');
        },
      },
      {
        label: 'Apagar dados locais',
        variant: 'btn-danger',
        onClick: async () => {
          closeChoiceModal();
          await unsubscribeRealtime();
          await signOutUser();
          clearAllWorkoutData();
          appState.exercises = buildFormExercisesFromTemplate(appState.selectedTpl, appState.selectedWeek);
          refreshWorkoutsFromStorage();
          renderAll();
          showToast('Você saiu da conta e os dados locais foram apagados.', 'info');
        },
      },
      {
        label: 'Cancelar',
        variant: 'btn-ghost',
        onClick: closeChoiceModal,
      },
    ],
  });
}

// --- Inicialização ---
function bindEvents() {
  for (const btn of dom.navButtons) {
    btn.addEventListener('click', () => {
      const targetTab = btn.dataset.tab;
      if (targetTab) switchTab(targetTab);
    });
  }

  window.addEventListener('online', () => {
    setOfflineOrLocalStatus(Boolean(appState.user));
    if (appState.user) {
      subscribeRealtime(appState.user.id);
      syncNow({ user: appState.user });
    }
  });

  window.addEventListener('offline', () => {
    setOfflineOrLocalStatus(Boolean(appState.user));
  });

  window.addEventListener('focus', () => {
    if (appState.user && navigator.onLine) {
      syncNow({ user: appState.user });
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && appState.user && navigator.onLine) {
      syncNow({ user: appState.user });
    }
  });
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./service-worker.js').catch(() => {
      // Falha silenciosa em ambientes sem suporte a SW
    });
  });
}

async function bootstrap() {
  bindEvents();
  registerServiceWorker();

  setSyncCallbacks({
    onStatusChange: (syncState) => {
      appState.syncState = syncState;
      renderHeader(dom.header, {
        workouts: appState.workouts,
        syncState: appState.syncState,
        user: appState.user,
        onRetrySync: () => syncNow({ user: appState.user }),
        onOpenAuth: () => openAuthModal('signin'),
      });
      if (appState.activeTab === 'backup') {
        renderMainTab();
      }
    },
    onDataChanged: () => {
      refreshWorkoutsFromStorage();
      renderAll();
    },
    onSessionExpired: () => {
      appState.user = getCurrentUser();
      showToast('Sua sessão expirou. Entre novamente para sincronizar.', 'error');
      renderAll();
    },
  });

  renderAll();

  await initAuth({
    onAuthChange: async (user, event) => {
      appState.user = user;
      setOfflineOrLocalStatus(Boolean(user));
      renderAll();

      if (user && (event === 'INITIAL_SESSION' || event === 'SIGNED_IN')) {
        await handleUserAuthenticated(user);
      } else if (!user && event === 'SIGNED_OUT') {
        await unsubscribeRealtime();
      }
    },
    onSessionExpired: () => {
      showToast('Sua sessão expirou. Seus treinos locais continuam salvos.', 'error');
    },
    onPasswordRecovery: () => {
      openAuthModal('recovery');
    },
  });
}

bootstrap();
