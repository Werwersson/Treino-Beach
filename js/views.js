// Renderização das telas, cabeçalho, modais e gráfico SVG manual (sem innerHTML)

import {
  TEMPLATES,
  CYCLE_WEEKS,
  getTemplateById,
  getTemplateLabel,
  getCycleWeekInfo,
  getAllExerciseNames,
} from './data.js';
import {
  el,
  clearEl,
  svgEl,
  formatDateBR,
  formatShortDateBR,
  formatWeekdayBR,
  getMondayOfCurrentWeekISO,
  daysSinceDate,
  formatNumberBR,
  parseWeightInput,
  parseRepsInput,
} from './utils.js';

// Calcula estatísticas do cabeçalho
function computeHeaderStats(workouts) {
  const total = workouts.length;
  const mondayISO = getMondayOfCurrentWeekISO();
  const weekCount = workouts.filter((w) => w.date >= mondayISO).length;

  let lastDaysText = '—';
  if (total > 0) {
    // workouts já vem ordenado do mais recente para o mais antigo
    const latestDate = workouts.reduce(
      (max, w) => (w.date > max ? w.date : max),
      workouts[0].date
    );
    const diff = daysSinceDate(latestDate);
    if (diff === 0) lastDaysText = 'Hoje';
    else if (diff === 1) lastDaysText = '1 dia';
    else if (diff !== null) lastDaysText = `${diff} dias`;
  }

  return { weekCount, total, lastDaysText };
}

export function renderHeader(container, { workouts, syncState, user, onRetrySync, onOpenAuth }) {
  clearEl(container);
  const stats = computeHeaderStats(workouts);

  let statusText = 'Modo local';
  let statusClass = 'sync-pill--local';
  if (syncState.status === 'offline') {
    statusText = 'Offline';
    statusClass = 'sync-pill--offline';
  } else if (syncState.status === 'syncing') {
    statusText = 'Sincronizando…';
    statusClass = 'sync-pill--syncing';
  } else if (syncState.status === 'synced') {
    statusText = 'Sincronizado';
    statusClass = 'sync-pill--synced';
  } else if (syncState.status === 'error') {
    statusText = 'Erro ao sincronizar';
    statusClass = 'sync-pill--error';
  }

  const syncControl = el('div', { className: 'header-sync-group' },
    el('span', { className: `sync-pill ${statusClass}`, text: statusText }),
    syncState.status === 'error'
      ? el('button', {
          type: 'button',
          className: 'sync-retry-btn',
          text: 'Tentar de novo',
          onClick: onRetrySync,
        })
      : null
  );

  const topRow = el('div', { className: 'header-top-row' },
    el('div', { className: 'header-brand' },
      el('h1', { className: 'header-title', text: 'Diário de Treino' })
    ),
    syncControl
  );

  const metricsRow = el('div', { className: 'header-metrics' },
    el('div', { className: 'metric-box' },
      el('span', { className: 'metric-value', text: String(stats.weekCount) }),
      el('span', { className: 'metric-label', text: 'Na semana' })
    ),
    el('div', { className: 'metric-box' },
      el('span', { className: 'metric-value', text: String(stats.total) }),
      el('span', { className: 'metric-label', text: 'Total de treinos' })
    ),
    el('div', { className: 'metric-box' },
      el('span', { className: 'metric-value', text: stats.lastDaysText }),
      el('span', { className: 'metric-label', text: 'Último treino' })
    )
  );

  const banner = el('div', { className: 'header-gradient' }, topRow, metricsRow);
  container.appendChild(banner);

  if (!user) {
    const notice = el('button', {
      type: 'button',
      className: 'auth-discrete-banner',
      onClick: onOpenAuth,
    },
      el('span', { text: 'Entre para sincronizar entre aparelhos' }),
      el('span', { className: 'auth-discrete-action', text: 'Entrar' })
    );
    container.appendChild(notice);
  }
}

// Busca a última vez que um exercício foi registrado no histórico
function findLastPerformance(exerciseName, workouts) {
  const targetKey = exerciseName.trim().toLowerCase();
  if (!targetKey) return null;

  for (const w of workouts) {
    if (!w || w.deleted_at || !Array.isArray(w.data)) continue;
    const match = w.data.find(
      (ex) => typeof ex?.name === 'string' && ex.name.trim().toLowerCase() === targetKey
    );
    if (match && Array.isArray(match.sets) && match.sets.length > 0) {
      return { date: w.date, sets: match.sets, isTime: Boolean(match.isTime) };
    }
  }
  return null;
}

function formatLastPerformanceText(perf) {
  if (!perf) return 'Primeira vez neste exercício';
  const parts = perf.sets.map((s) => {
    const kg = Number(s.kg) || 0;
    const reps = Number(s.reps) || 0;
    if (kg > 0 && reps > 0) {
      return `${formatNumberBR(kg)}×${reps}${perf.isTime ? 's' : ''}`;
    }
    if (kg > 0) return `${formatNumberBR(kg)} kg`;
    if (perf.isTime) return `${reps} s`;
    return `${reps} reps`;
  });
  return `Última vez (${formatShortDateBR(perf.date)}): ${parts.join(' · ')}`;
}

// Aba 1: Treinar
export function renderTrainView(container, state, handlers) {
  clearEl(container);

  const { selectedTpl, selectedWeek = 1, selectedDate, exercises, workouts, editingWorkout = null } = state;
  const tplObj = getTemplateById(selectedTpl);
  const weekNum = [1, 2, 3, 4].includes(Number(selectedWeek)) ? Number(selectedWeek) : 1;
  const weekInfo = getCycleWeekInfo(weekNum);
  const isEditing = Boolean(editingWorkout);

  // Banner de edição quando editando um treino salvo do histórico
  if (isEditing) {
    container.appendChild(
      el('section', { className: 'card backup-card' },
        el('div', { className: 'history-card-top', style: 'margin-bottom: 0;' },
          el('div', { className: 'history-badge-group' },
            el('span', { className: 'tpl-badge', text: 'Editando treino salvo' }),
            el('span', { className: 'history-date', text: formatDateBR(editingWorkout.date) })
          ),
          el('button', {
            type: 'button',
            className: 'btn btn-secondary',
            text: 'Cancelar',
            onClick: handlers.onCancelEdit,
          })
        )
      )
    );
  }

  // Chips de ficha + chips de semana + seletor de data
  const chipsRow = !isEditing
    ? el('div', { className: 'chips-row', role: 'tablist', 'aria-label': 'Fichas de treino' },
        TEMPLATES.map((t) =>
          el('button', {
            type: 'button',
            className: `chip-btn ${t.id === selectedTpl ? 'is-active' : ''}`,
            text: t.chipLabel,
            onClick: () => handlers.onSelectTemplate(t.id),
          })
        )
      )
    : null;

  const weekChipsRow = !isEditing && selectedTpl !== 'Livre'
    ? el('div', { className: 'chips-row', role: 'tablist', 'aria-label': 'Semana do ciclo' },
        CYCLE_WEEKS.map((w) =>
          el('button', {
            type: 'button',
            className: `chip-btn ${w.week === weekNum ? 'is-active' : ''}`,
            text: w.chipLabel,
            onClick: () => handlers.onSelectWeek && handlers.onSelectWeek(w.week),
          })
        )
      )
    : null;

  const dateRow = el('div', { className: 'train-meta-row' },
    el('div', { className: 'train-tpl-heading' },
      el('h2', { className: 'section-title', text: tplObj.title })
    ),
    el('label', { className: 'date-field' },
      el('span', { className: 'date-field-label', text: 'Data' }),
      el('input', {
        type: 'date',
        className: 'input-control date-input',
        value: selectedDate,
        onChange: (e) => handlers.onChangeDate(e.target.value),
      })
    )
  );

  const cycleNote = !isEditing && selectedTpl !== 'Livre'
    ? el('div', {
        className: 'exercise-last-perf',
        text: `~60 min · ${weekInfo.summary} Qua, sáb e dom: descanso ou beach tennis.`,
      })
    : null;

  const topCard = el('section', { className: 'train-controls' }, chipsRow, weekChipsRow, dateRow, cycleNote);
  container.appendChild(topCard);

  // Lista de exercícios
  const listWrap = el('div', { className: 'exercise-list' });

  if (!isEditing && tplObj.warmup && exercises.length > 0) {
    listWrap.appendChild(
      el('section', { className: 'card' },
        el('div', { className: 'history-ex-name', text: 'Aquecimento' }),
        el('div', { className: 'exercise-last-perf', text: tplObj.warmup.replace(/^Aquecimento\s*:\s*/i, '') })
      )
    );
  }

  if (exercises.length === 0) {
    listWrap.appendChild(
      el('div', { className: 'empty-card' },
        el('p', {
          className: 'empty-text',
          text: 'Nenhum exercício na lista. Adicione exercícios abaixo para montar seu treino livre.',
        })
      )
    );
  }

  exercises.forEach((ex, exIdx) => {
    const restText = ex.rest > 0 ? `descanso ${ex.rest} s` : 'sem descanso';
    const effortText = ex.effort ? `esforço ${ex.effort}/10` : '';
    const metaText = [ex.target, restText, effortText].filter(Boolean).join(' · ');
    const lastPerf = findLastPerformance(ex.name, workouts);

    const cardHeader = el('div', { className: 'exercise-card-header' },
      el('div', { className: 'exercise-title-group' },
        el('h3', { className: 'exercise-name', text: ex.name }),
        el('div', { className: 'exercise-meta-badge', text: metaText }),
        el('div', { className: 'exercise-last-perf', text: formatLastPerformanceText(lastPerf) }),
        ex.tip ? el('div', { className: 'exercise-last-perf', text: `Dica: ${ex.tip}` }) : null,
        ex.alt ? el('div', { className: 'exercise-last-perf', text: `Alternativa: ${ex.alt}` }) : null
      ),
      el('button', {
        type: 'button',
        className: 'icon-text-btn danger-subtle',
        text: 'Remover',
        'aria-label': `Remover exercício ${ex.name}`,
        onClick: () => handlers.onRemoveExercise(exIdx),
      })
    );

    const setsHeader = el('div', { className: 'sets-header-row' },
      el('span', { text: 'Série' }),
      el('span', { text: 'kg' }),
      el('span', { text: ex.isTime ? 'seg' : 'reps' }),
      el('span', { text: 'Feita' }),
      el('span', { text: '' })
    );

    const setsContainer = el('div', { className: 'sets-list' },
      ex.sets.map((s, setIdx) => {
        const kgInput = el('input', {
          type: 'text',
          inputmode: 'decimal',
          className: 'input-control set-input',
          placeholder: '0',
          value: s.kg,
          'aria-label': `Carga em kg da série ${setIdx + 1} de ${ex.name}`,
          onInput: (e) => handlers.onUpdateSetField(exIdx, setIdx, 'kg', e.target.value),
        });

        const repsInput = el('input', {
          type: 'text',
          inputmode: 'numeric',
          className: 'input-control set-input',
          placeholder: ex.isTime ? 's' : '0',
          value: s.reps,
          'aria-label': `${ex.isTime ? 'Segundos' : 'Repetições'} da série ${setIdx + 1} de ${ex.name}`,
          onInput: (e) => handlers.onUpdateSetField(exIdx, setIdx, 'reps', e.target.value),
        });

        const doneBtn = el('button', {
          type: 'button',
          className: `set-done-btn ${s.done ? 'is-done' : ''}`,
          text: '✓',
          'aria-pressed': s.done ? 'true' : 'false',
          'aria-label': `Marcar série ${setIdx + 1} como feita`,
          onClick: () => handlers.onToggleSetDone(exIdx, setIdx),
        });

        const removeSetBtn = el('button', {
          type: 'button',
          className: 'set-remove-btn',
          text: '×',
          'aria-label': `Remover série ${setIdx + 1}`,
          onClick: () => handlers.onRemoveSet(exIdx, setIdx),
        });

        return el('div', { className: `set-row ${s.done ? 'is-done' : ''}` },
          el('span', { className: 'set-index', text: String(setIdx + 1) }),
          kgInput,
          repsInput,
          doneBtn,
          removeSetBtn
        );
      })
    );

    const addSetBtn = el('button', {
      type: 'button',
      className: 'btn btn-ghost btn-add-set',
      text: '+ Adicionar série',
      onClick: () => handlers.onAddSet(exIdx),
    });

    const card = el('article', { className: 'card exercise-card' },
      cardHeader,
      setsHeader,
      setsContainer,
      addSetBtn
    );

    listWrap.appendChild(card);
  });

  if (!isEditing && tplObj.cooldown && exercises.length > 0) {
    listWrap.appendChild(
      el('section', { className: 'card' },
        el('div', { className: 'history-ex-name', text: 'Volta à calma' }),
        el('div', { className: 'exercise-last-perf', text: tplObj.cooldown.replace(/^Volta à calma\s*:\s*/i, '') })
      )
    );
  }

  container.appendChild(listWrap);

  // Botões de ação da aba Treinar
  const actionsWrap = el('div', { className: 'train-bottom-actions' },
    el('button', {
      type: 'button',
      className: 'btn btn-secondary btn-full',
      text: '+ Adicionar exercício',
      onClick: handlers.onOpenAddExercise,
    }),
    el('button', {
      type: 'button',
      className: 'btn btn-primary btn-save-workout btn-full',
      text: isEditing ? 'Salvar alterações' : 'Salvar treino',
      onClick: handlers.onSaveWorkout,
    })
  );

  container.appendChild(actionsWrap);
}

// Aba 2: Histórico
export function renderHistoryView(container, { workouts, confirmDeleteId }, handlers) {
  clearEl(container);

  const header = el('div', { className: 'section-header' },
    el('h2', { className: 'section-title', text: 'Histórico de treinos' }),
    el('span', {
      className: 'section-count',
      text: `${workouts.length} ${workouts.length === 1 ? 'registro' : 'registros'}`,
    })
  );
  container.appendChild(header);

  if (workouts.length === 0) {
    container.appendChild(
      el('div', { className: 'card empty-card' },
        el('p', {
          className: 'empty-text',
          text: 'Você ainda não salvou nenhum treino. Vá até a aba Treinar para registrar o primeiro.',
        }),
        el('button', {
          type: 'button',
          className: 'btn btn-primary',
          text: 'Ir para Treinar',
          onClick: handlers.onGoToTrain,
        })
      )
    );
    return;
  }

  const list = el('div', { className: 'history-list' });

  for (const w of workouts) {
    const isConfirming = confirmDeleteId === w.id;
    const weekday = formatWeekdayBR(w.date);
    const dateLabel = weekday ? `${formatDateBR(w.date)} · ${weekday}` : formatDateBR(w.date);

    const cardTop = el('div', { className: 'history-card-top' },
      el('div', { className: 'history-badge-group' },
        el('span', { className: 'tpl-badge', text: getTemplateLabel(w.tpl) }),
        el('span', { className: 'history-date', text: dateLabel })
      ),
      el('div', { className: 'history-badge-group' },
        el('button', {
          type: 'button',
          className: 'icon-text-btn',
          text: 'Editar',
          'aria-label': `Editar treino de ${formatDateBR(w.date)}`,
          onClick: () => handlers.onRequestEdit && handlers.onRequestEdit(w.id),
        }),
        el('button', {
          type: 'button',
          className: `btn btn-delete-confirm ${isConfirming ? 'is-confirming' : ''}`,
          text: isConfirming ? 'Confirmar?' : 'Apagar',
          onClick: () => handlers.onRequestDelete(w.id),
        })
      )
    );

    const exRows = el('div', { className: 'history-exercises' },
      w.data.map((ex) => {
        const setsChips = ex.sets.map((s) => {
          const kg = Number(s.kg) || 0;
          const reps = Number(s.reps) || 0;
          let label;
          if (kg > 0 && reps > 0) {
            label = `${formatNumberBR(kg)} kg × ${reps}${ex.isTime ? ' s' : ''}`;
          } else if (kg > 0) {
            label = `${formatNumberBR(kg)} kg`;
          } else if (ex.isTime) {
            label = `${reps} s`;
          } else {
            label = `${reps} reps`;
          }
          return el('span', { className: 'history-set-pill', text: label });
        });

        return el('div', { className: 'history-ex-item' },
          el('div', { className: 'history-ex-name', text: ex.name }),
          el('div', { className: 'history-sets-wrap' }, setsChips)
        );
      })
    );

    list.appendChild(el('article', { className: 'card history-card' }, cardTop, exRows));
  }

  container.appendChild(list);
}

// Aba 3: Evolução (gráfico SVG feito à mão)
export function renderEvolutionView(container, { workouts, selectedExercise, selectedMetric = 'max' }, handlers) {
  clearEl(container);

  const exerciseNames = getAllExerciseNames(workouts);
  const currentChoice =
    selectedExercise && exerciseNames.includes(selectedExercise)
      ? selectedExercise
      : exerciseNames[0] || '';
  const metric = selectedMetric === 'volume' ? 'volume' : 'max';

  const header = el('div', { className: 'section-header' },
    el('h2', { className: 'section-title', text: 'Evolução das cargas' })
  );
  container.appendChild(header);

  const selectEl = el('select', {
    className: 'input-control select-control',
    'aria-label': 'Selecionar exercício',
    onChange: (e) => handlers.onSelectExercise(e.target.value),
  },
    exerciseNames.map((name) =>
      el('option', { value: name, text: name, selected: name === currentChoice })
    )
  );

  const metricChips = el('div', {
    className: 'chips-row',
    role: 'tablist',
    'aria-label': 'Métrica de evolução',
    style: 'margin-top: 10px; padding-bottom: 0;',
  },
    el('button', {
      type: 'button',
      className: `chip-btn ${metric === 'max' ? 'is-active' : ''}`,
      text: 'Maior carga / marca',
      onClick: () => handlers.onSelectMetric && handlers.onSelectMetric('max'),
    }),
    el('button', {
      type: 'button',
      className: `chip-btn ${metric === 'volume' ? 'is-active' : ''}`,
      text: 'Volume total',
      onClick: () => handlers.onSelectMetric && handlers.onSelectMetric('volume'),
    })
  );

  const selectorCard = el('div', { className: 'card selector-card' },
    el('label', { className: 'field-label', text: 'Exercício' }),
    selectEl,
    metricChips
  );
  container.appendChild(selectorCard);

  // Coleta ocorrências em ordem cronológica (mais antigo -> mais recente)
  const targetKey = currentChoice.trim().toLowerCase();
  const pointsAll = [];
  const chronological = [...workouts].sort((a, b) => a.date.localeCompare(b.date));

  for (const w of chronological) {
    if (!Array.isArray(w.data)) continue;
    const match = w.data.find(
      (ex) => typeof ex?.name === 'string' && ex.name.trim().toLowerCase() === targetKey
    );
    if (!match || !Array.isArray(match.sets) || match.sets.length === 0) continue;

    const maxKg = Math.max(...match.sets.map((s) => Number(s.kg) || 0));
    const maxReps = Math.max(...match.sets.map((s) => Number(s.reps) || 0));
    const volumeKg = match.sets.reduce((acc, s) => {
      const kg = Number(s.kg) || 0;
      const reps = Number(s.reps) || 0;
      if (kg > 0 && reps > 0) return acc + kg * reps;
      if (kg > 0) return acc + kg;
      return acc;
    }, 0);
    const volumeReps = match.sets.reduce((acc, s) => acc + (Number(s.reps) || 0), 0);

    pointsAll.push({
      date: w.date,
      maxKg,
      maxReps,
      volumeKg,
      volumeReps,
      isTime: Boolean(match.isTime),
    });
  }

  if (pointsAll.length === 0) {
    container.appendChild(
      el('div', { className: 'card empty-card' },
        el('p', {
          className: 'empty-text',
          text: 'Ainda não há treinos registrados para este exercício.',
        })
      )
    );
    return;
  }

  // Decide métrica principal: kg quando houver carga > 0, caso contrário segundos/reps
  const hasWeight = pointsAll.some((p) => p.maxKg > 0);
  const unit = hasWeight ? 'kg' : (pointsAll.some((p) => p.isTime) ? 's' : 'reps');
  const seriesAll = pointsAll.map((p) => ({
    date: p.date,
    value:
      metric === 'volume'
        ? (hasWeight ? p.volumeKg : p.volumeReps)
        : (hasWeight ? p.maxKg : p.maxReps),
  }));

  // Recorde histórico geral e últimos 12 treinos para o gráfico
  const record = Math.max(...seriesAll.map((p) => p.value));
  const latest = seriesAll[seriesAll.length - 1].value;
  const firstOverall = seriesAll[0].value;
  const delta = latest - firstOverall;
  const deltaPrefix = delta > 0 ? '+' : '';
  const deltaText = `${deltaPrefix}${formatNumberBR(delta)} ${unit}`;
  const latestLabel = metric === 'volume' ? 'Último volume' : (hasWeight ? 'Última carga' : 'Última marca');
  const chartTitle =
    metric === 'volume'
      ? `Volume total por treino (${unit}, últimos 12)`
      : (hasWeight ? 'Maior carga por treino (últimos 12)' : `Maior marca por treino (${unit})`);

  const kpis = el('div', { className: 'evo-kpi-grid' },
    el('div', { className: 'card evo-kpi' },
      el('span', { className: 'evo-kpi-label', text: 'Recorde' }),
      el('span', { className: 'evo-kpi-value', text: `${formatNumberBR(record)} ${unit}` })
    ),
    el('div', { className: 'card evo-kpi' },
      el('span', { className: 'evo-kpi-label', text: latestLabel }),
      el('span', { className: 'evo-kpi-value', text: `${formatNumberBR(latest)} ${unit}` })
    ),
    el('div', { className: 'card evo-kpi' },
      el('span', { className: 'evo-kpi-label', text: 'Variação' }),
      el('span', {
        className: `evo-kpi-value ${delta > 0 ? 'is-positive' : delta < 0 ? 'is-negative' : ''}`,
        text: deltaText,
      })
    )
  );
  container.appendChild(kpis);

  const last12 = seriesAll.slice(-12);
  const chartCard = el('div', { className: 'card chart-card' },
    el('div', { className: 'chart-title-row' },
      el('span', {
        className: 'chart-title',
        text: chartTitle,
      })
    ),
    buildEvolutionSVG(last12, unit)
  );
  container.appendChild(chartCard);
}

function buildEvolutionSVG(points, unit) {
  const W = 360;
  const H = 200;
  const values = points.map((p) => p.value);
  let minV = Math.min(...values);
  let maxV = Math.max(...values);

  if (minV === maxV) {
    minV = Math.max(0, minV - 5);
    maxV = maxV + 5;
  } else {
    const spread = maxV - minV;
    minV = Math.max(0, minV - spread * 0.15);
    maxV = maxV + spread * 0.15;
  }

  const padL = maxV >= 1000 ? 52 : 42;
  const padR = 18;
  const padT = 22;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const getX = (i) => {
    if (points.length === 1) return padL + plotW / 2;
    return padL + (i / (points.length - 1)) * plotW;
  };
  const getY = (v) => padT + plotH - ((v - minV) / (maxV - minV)) * plotH;

  const gradId = 'evoAreaGrad';
  const defs = svgEl('defs', {},
    svgEl('linearGradient', { id: gradId, x1: '0', y1: '0', x2: '0', y2: '1' },
      svgEl('stop', { offset: '0%', 'stop-color': '#ff6b35', 'stop-opacity': '0.32' }),
      svgEl('stop', { offset: '100%', 'stop-color': '#ffb703', 'stop-opacity': '0.02' })
    )
  );

  // Linhas horizontais de grade (3 níveis)
  const gridGroup = svgEl('g', { class: 'svg-grid' });
  const tickValues = [minV, (minV + maxV) / 2, maxV];
  for (const tv of tickValues) {
    const y = getY(tv);
    gridGroup.appendChild(
      svgEl('line', {
        x1: padL,
        y1: y.toFixed(1),
        x2: W - padR,
        y2: y.toFixed(1),
        class: 'svg-grid-line',
      })
    );
    gridGroup.appendChild(
      svgEl('text', {
        x: padL - 6,
        y: (y + 4).toFixed(1),
        'text-anchor': 'end',
        class: 'svg-axis-label',
      }, `${formatNumberBR(tv)}`)
    );
  }

  const coords = points.map((p, i) => ({
    x: getX(i),
    y: getY(p.value),
    value: p.value,
    date: p.date,
  }));

  const lineD = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');

  const areaD =
    coords.length > 1
      ? `${lineD} L ${coords[coords.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';

  const svg = svgEl('svg', {
    viewBox: `0 0 ${W} ${H}`,
    class: 'evo-svg',
    role: 'img',
    'aria-label': `Gráfico de evolução em ${unit}`,
  }, defs, gridGroup);

  if (areaD) {
    svg.appendChild(svgEl('path', { d: areaD, fill: `url(#${gradId})` }));
  }

  if (coords.length > 1) {
    svg.appendChild(
      svgEl('path', {
        d: lineD,
        fill: 'none',
        stroke: '#ff6b35',
        'stroke-width': '3',
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
      })
    );
  }

  // Pontos e rótulos de data
  coords.forEach((c, idx) => {
    svg.appendChild(
      svgEl('circle', {
        cx: c.x.toFixed(1),
        cy: c.y.toFixed(1),
        r: coords.length > 8 ? '4' : '5',
        fill: '#ffffff',
        stroke: '#ff6b35',
        'stroke-width': '2.5',
      })
    );

    // Valor acima do ponto (mostra primeiro, último, recorde ou todos se <= 6)
    const showValue =
      coords.length <= 6 ||
      idx === 0 ||
      idx === coords.length - 1 ||
      c.value === Math.max(...values);

    if (showValue) {
      svg.appendChild(
        svgEl('text', {
          x: c.x.toFixed(1),
          y: Math.max(12, c.y - 9).toFixed(1),
          'text-anchor': 'middle',
          class: 'svg-point-label',
        }, formatNumberBR(c.value))
      );
    }

    // Rótulo do eixo X alternado quando houver muitos pontos
    const showDate =
      coords.length <= 6 ||
      idx === 0 ||
      idx === coords.length - 1 ||
      idx % Math.ceil(coords.length / 5) === 0;

    if (showDate) {
      svg.appendChild(
        svgEl('text', {
          x: c.x.toFixed(1),
          y: (H - 8).toFixed(1),
          'text-anchor': 'middle',
          class: 'svg-axis-label',
        }, formatShortDateBR(c.date))
      );
    }
  });

  return svg;
}

// Aba 4: Backup e Conta
export function renderBackupView(container, { user, syncState, backupJson, isConfigured }, handlers) {
  clearEl(container);

  // Seção de Conta
  const accountSection = el('section', { className: 'card backup-card' },
    el('h2', { className: 'card-title', text: 'Conta e sincronização' }),
    user
      ? el('div', { className: 'account-info' },
          el('div', { className: 'account-email-box' },
            el('span', { className: 'field-label', text: 'Conectado como' }),
            el('strong', { className: 'account-email', text: user.email || 'Usuário conectado' })
          ),
          el('div', { className: 'account-actions' },
            el('button', {
              type: 'button',
              className: 'btn btn-secondary',
              text: syncState.status === 'syncing' ? 'Sincronizando…' : 'Sincronizar agora',
              disabled: syncState.status === 'syncing',
              onClick: handlers.onManualSync,
            }),
            el('button', {
              type: 'button',
              className: 'btn btn-danger-outline',
              text: 'Sair',
              onClick: handlers.onRequestSignOut,
            })
          )
        )
      : el('div', { className: 'account-logged-out' },
          el('p', {
            className: 'muted-text',
            text: isConfigured
              ? 'Entre com seu e-mail e senha para salvar e sincronizar seus treinos na nuvem entre aparelhos.'
              : 'Configure o Supabase em config.js para habilitar login e sincronização na nuvem. Enquanto isso, seus dados ficam salvos neste aparelho.',
          }),
          el('button', {
            type: 'button',
            className: 'btn btn-primary btn-full',
            text: 'Entrar ou criar conta',
            onClick: handlers.onOpenAuth,
          })
        )
  );
  container.appendChild(accountSection);

  // Seção de Exportar Backup
  const exportOutput = el('textarea', {
    className: 'input-control backup-textarea',
    rows: '5',
    readonly: 'readonly',
    value: backupJson,
    'aria-label': 'JSON do backup dos treinos',
  });

  const exportCard = el('section', { className: 'card backup-card' },
    el('h2', { className: 'card-title', text: 'Exportar backup (JSON)' }),
    el('p', {
      className: 'muted-text',
      text: 'Gere uma cópia completa dos seus treinos para guardar ou transferir manualmente.',
    }),
    exportOutput,
    el('div', { className: 'backup-btn-row' },
      el('button', {
        type: 'button',
        className: 'btn btn-secondary',
        text: 'Copiar JSON',
        onClick: () => handlers.onCopyBackup(exportOutput),
      }),
      el('button', {
        type: 'button',
        className: 'btn btn-primary',
        text: 'Baixar arquivo',
        onClick: handlers.onDownloadBackup,
      })
    )
  );
  container.appendChild(exportCard);

  // Seção de Importar Backup
  const importTextarea = el('textarea', {
    className: 'input-control backup-textarea',
    rows: '5',
    placeholder: 'Cole aqui o JSON do backup...',
    'aria-label': 'Colar JSON de backup para importar',
  });

  const fileInput = el('input', {
    type: 'file',
    accept: '.json,application/json',
    className: 'file-input-hidden',
    onChange: (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      handlers.onImportFile(file, () => {
        e.target.value = '';
      });
    },
  });

  const importCard = el('section', { className: 'card backup-card' },
    el('h2', { className: 'card-title', text: 'Importar backup' }),
    el('p', {
      className: 'muted-text',
      text: 'Os treinos importados são somados aos atuais sem duplicar registros.',
    }),
    importTextarea,
    fileInput,
    el('div', { className: 'backup-btn-row' },
      el('button', {
        type: 'button',
        className: 'btn btn-secondary',
        text: 'Escolher arquivo',
        onClick: () => fileInput.click(),
      }),
      el('button', {
        type: 'button',
        className: 'btn btn-primary',
        text: 'Importar texto',
        onClick: () => handlers.onImportText(importTextarea.value, () => {
          importTextarea.value = '';
        }),
      })
    )
  );
  container.appendChild(importCard);
}

// Cronômetro de descanso flutuante
export function renderRestTimer(container, timerState, handlers) {
  clearEl(container);
  if (!timerState.active) {
    container.classList.add('is-hidden');
    return;
  }

  container.classList.remove('is-hidden');
  const remaining = Math.max(0, timerState.remainingSeconds);
  const mins = Math.floor(remaining / 60);
  const secs = remaining % 60;
  const formatted = mins > 0
    ? `${mins}:${String(secs).padStart(2, '0')}`
    : `${secs} s`;

  const pct = timerState.totalSeconds > 0
    ? Math.max(0, Math.min(100, Math.round((remaining / timerState.totalSeconds) * 100)))
    : 0;

  const box = el('div', { className: `rest-timer-bar ${remaining === 0 ? 'is-finished' : ''}` },
    el('div', { className: 'rest-timer-progress', style: `width: ${pct}%` }),
    el('div', { className: 'rest-timer-content' },
      el('div', { className: 'rest-timer-info' },
        el('span', {
          className: 'rest-timer-label',
          text: remaining === 0 ? 'Descanso concluído!' : `Descanso · ${timerState.exerciseName}`,
        }),
        el('span', { className: 'rest-timer-time', text: formatted })
      ),
      el('div', { className: 'rest-timer-actions' },
        el('button', {
          type: 'button',
          className: 'btn btn-timer-plus',
          text: '+15 s',
          onClick: handlers.onAdd15s,
        }),
        el('button', {
          type: 'button',
          className: 'btn btn-timer-close',
          text: '×',
          'aria-label': 'Fechar cronômetro',
          onClick: handlers.onClose,
        })
      )
    )
  );

  container.appendChild(box);
}

// Modal de Login / Cadastro / Esqueci minha senha / Nova senha
export function renderAuthModal(
  container,
  { open, mode, loading, errorMsg, infoMsg, rememberedEmail = '', rememberEmail = true },
  handlers
) {
  clearEl(container);
  if (!open) {
    container.classList.add('is-hidden');
    return;
  }
  container.classList.remove('is-hidden');

  const emailInput = el('input', {
    id: 'auth-email',
    name: 'email',
    type: 'email',
    className: 'input-control',
    placeholder: 'seu@email.com',
    autocomplete: mode === 'signin' ? 'username' : 'email',
    value: mode !== 'recovery' ? rememberedEmail : '',
    required: true,
  });

  const passwordInput = el('input', {
    id: 'auth-password',
    name: 'password',
    type: 'password',
    className: 'input-control',
    placeholder: 'Mínimo de 6 caracteres',
    autocomplete: mode === 'signup' || mode === 'recovery' ? 'new-password' : 'current-password',
    required: true,
  });

  const confirmInput = el('input', {
    id: 'auth-confirm-password',
    name: 'confirmPassword',
    type: 'password',
    className: 'input-control',
    placeholder: 'Repita a senha',
    autocomplete: 'new-password',
    required: true,
  });

  const rememberCheck = el('input', {
    type: 'checkbox',
    checked: Boolean(rememberEmail),
  });

  let title = 'Entrar na sua conta';
  let submitLabel = 'Entrar';
  if (mode === 'signup') {
    title = 'Criar conta';
    submitLabel = 'Criar conta';
  } else if (mode === 'reset') {
    title = 'Esqueci minha senha';
    submitLabel = 'Enviar link de recuperação';
  } else if (mode === 'recovery') {
    title = 'Definir nova senha';
    submitLabel = 'Salvar nova senha';
  }

  const formFields = [];
  if (mode !== 'recovery') {
    formFields.push(
      el('label', { className: 'modal-field' },
        el('span', { className: 'field-label', text: 'E-mail' }),
        emailInput
      )
    );
  }
  if (mode === 'signin' || mode === 'signup' || mode === 'recovery') {
    formFields.push(
      el('label', { className: 'modal-field' },
        el('span', { className: 'field-label', text: mode === 'recovery' ? 'Nova senha' : 'Senha' }),
        passwordInput
      )
    );
  }
  if (mode === 'signup' || mode === 'recovery') {
    formFields.push(
      el('label', { className: 'modal-field' },
        el('span', { className: 'field-label', text: 'Confirmar senha' }),
        confirmInput
      )
    );
  }
  if (mode !== 'recovery') {
    formFields.push(
      el('label', { className: 'checkbox-field' },
        rememberCheck,
        el('span', { text: 'Lembrar meu e-mail neste aparelho' })
      )
    );
  }

  const form = el('form', {
    className: 'modal-form',
    method: 'post',
    action: '#',
    autocomplete: 'on',
    onSubmit: (e) => {
      e.preventDefault();
      handlers.onSubmit({
        mode,
        email: emailInput.value,
        password: passwordInput.value,
        confirmPassword: confirmInput.value,
        rememberEmail: rememberCheck.checked,
      });
    },
  },
    ...formFields,
    errorMsg ? el('div', { className: 'form-alert form-alert--error', text: errorMsg }) : null,
    infoMsg ? el('div', { className: 'form-alert form-alert--success', text: infoMsg }) : null,
    el('button', {
      type: 'submit',
      className: 'btn btn-primary btn-full',
      text: loading ? 'Aguarde…' : submitLabel,
      disabled: loading,
    })
  );

  const switcher = el('div', { className: 'auth-switcher' },
    mode !== 'signin' && mode !== 'recovery'
      ? el('button', {
          type: 'button',
          className: 'link-btn',
          text: 'Já tenho conta (Entrar)',
          onClick: () => handlers.onChangeMode('signin'),
        })
      : null,
    mode !== 'signup' && mode !== 'recovery'
      ? el('button', {
          type: 'button',
          className: 'link-btn',
          text: 'Criar nova conta',
          onClick: () => handlers.onChangeMode('signup'),
        })
      : null,
    mode === 'signin'
      ? el('button', {
          type: 'button',
          className: 'link-btn',
          text: 'Esqueci minha senha',
          onClick: () => handlers.onChangeMode('reset'),
        })
      : null
  );

  const dialog = el('div', { className: 'modal-card', role: 'dialog', 'aria-modal': 'true' },
    el('div', { className: 'modal-header' },
      el('h2', { className: 'modal-title', text: title }),
      el('button', {
        type: 'button',
        className: 'modal-close-btn',
        text: '×',
        'aria-label': 'Fechar',
        onClick: handlers.onClose,
      })
    ),
    form,
    switcher
  );

  container.appendChild(el('div', { className: 'modal-backdrop', onClick: (e) => {
    if (e.target === e.currentTarget) handlers.onClose();
  } }, dialog));
}

// Modal para adicionar novo exercício ao treino atual
export function renderAddExerciseModal(container, { open }, handlers) {
  clearEl(container);
  if (!open) {
    container.classList.add('is-hidden');
    return;
  }
  container.classList.remove('is-hidden');

  const nameInput = el('input', {
    type: 'text',
    className: 'input-control',
    placeholder: 'Ex.: Rosca direta com barra',
    maxlength: '120',
    required: true,
  });

  const setsInput = el('input', {
    type: 'number',
    inputmode: 'numeric',
    className: 'input-control',
    value: '3',
    min: '1',
    max: '20',
  });

  const repsInput = el('input', {
    type: 'text',
    className: 'input-control',
    placeholder: 'Ex.: 10–12 ou 30 s',
    value: '10',
    maxlength: '60',
  });

  const restInput = el('input', {
    type: 'number',
    inputmode: 'numeric',
    className: 'input-control',
    value: '60',
    min: '0',
    max: '600',
  });

  const timeCheck = el('input', { type: 'checkbox' });

  const form = el('form', {
    className: 'modal-form',
    onSubmit: (e) => {
      e.preventDefault();
      const name = nameInput.value.trim();
      if (!name) return;
      const setsCount = Math.max(1, Math.min(20, parseRepsInput(setsInput.value) || 3));
      const rest = Math.max(0, Math.min(3600, parseRepsInput(restInput.value)));
      const repsLabel = repsInput.value.trim() || (timeCheck.checked ? '30 s' : '10');
      handlers.onConfirm({
        name,
        setsCount,
        repsLabel,
        rest,
        isTime: timeCheck.checked,
      });
    },
  },
    el('label', { className: 'modal-field' },
      el('span', { className: 'field-label', text: 'Nome do exercício' }),
      nameInput
    ),
    el('div', { className: 'modal-grid-3' },
      el('label', { className: 'modal-field' },
        el('span', { className: 'field-label', text: 'Séries' }),
        setsInput
      ),
      el('label', { className: 'modal-field' },
        el('span', { className: 'field-label', text: 'Meta reps/tempo' }),
        repsInput
      ),
      el('label', { className: 'modal-field' },
        el('span', { className: 'field-label', text: 'Descanso (s)' }),
        restInput
      )
    ),
    el('label', { className: 'checkbox-field' },
      timeCheck,
      el('span', { text: 'Exercício medido por tempo (segundos)' })
    ),
    el('div', { className: 'modal-actions-row' },
      el('button', {
        type: 'button',
        className: 'btn btn-secondary',
        text: 'Cancelar',
        onClick: handlers.onClose,
      }),
      el('button', {
        type: 'submit',
        className: 'btn btn-primary',
        text: 'Adicionar',
      })
    )
  );

  const dialog = el('div', { className: 'modal-card', role: 'dialog', 'aria-modal': 'true' },
    el('div', { className: 'modal-header' },
      el('h2', { className: 'modal-title', text: 'Adicionar exercício' }),
      el('button', {
        type: 'button',
        className: 'modal-close-btn',
        text: '×',
        'aria-label': 'Fechar',
        onClick: handlers.onClose,
      })
    ),
    form
  );

  container.appendChild(el('div', { className: 'modal-backdrop', onClick: (e) => {
    if (e.target === e.currentTarget) handlers.onClose();
  } }, dialog));

  setTimeout(() => nameInput.focus(), 30);
}

// Modal genérico de confirmação/escolha (primeiro login ou saída de conta)
export function renderChoiceModal(container, modalState) {
  clearEl(container);
  if (!modalState || !modalState.open) {
    container.classList.add('is-hidden');
    return;
  }
  container.classList.remove('is-hidden');

  const dialog = el('div', { className: 'modal-card', role: 'dialog', 'aria-modal': 'true' },
    el('div', { className: 'modal-header' },
      el('h2', { className: 'modal-title', text: modalState.title })
    ),
    el('p', { className: 'modal-body-text', text: modalState.message }),
    el('div', { className: 'modal-choice-buttons' },
      modalState.buttons.map((b) =>
        el('button', {
          type: 'button',
          className: `btn ${b.variant || 'btn-secondary'} btn-full`,
          text: b.label,
          onClick: b.onClick,
        })
      )
    )
  );

  container.appendChild(el('div', { className: 'modal-backdrop' }, dialog));
}
