// Fichas de treino iniciais e utilitários de catálogo de exercícios

export const TEMPLATES = [
  {
    id: 'A',
    chipLabel: 'A · Seg',
    title: 'Ficha A · Força de pernas (segunda)',
    exercises: [
      { name: 'Agachamento com barra', sets: 3, reps: '8–10', rest: 120, isTime: false },
      { name: 'Leg press', sets: 3, reps: '10–12', rest: 90, isTime: false },
      { name: 'Afundo búlgaro com halteres', sets: 3, reps: '8 cada perna', rest: 90, isTime: false },
      { name: 'Stiff com barra', sets: 3, reps: '10', rest: 90, isTime: false },
      { name: 'Cadeira flexora', sets: 3, reps: '12', rest: 60, isTime: false },
      { name: 'Panturrilha em pé com halteres', sets: 3, reps: '15', rest: 60, isTime: false },
    ],
  },
  {
    id: 'B',
    chipLabel: 'B · Ter',
    title: 'Ficha B · Superior, ombros e core (terça)',
    exercises: [
      { name: 'Supino com halteres', sets: 3, reps: '10', rest: 90, isTime: false },
      { name: 'Remada baixa na polia', sets: 3, reps: '12', rest: 90, isTime: false },
      { name: 'Desenvolvimento com halteres', sets: 2, reps: '10', rest: 90, isTime: false },
      { name: 'Face pull na polia', sets: 3, reps: '15', rest: 60, isTime: false },
      { name: 'Rotação externa do ombro na polia', sets: 2, reps: '15 cada braço', rest: 45, isTime: false },
      { name: 'Prancha abdominal', sets: 3, reps: '40 s', rest: 45, isTime: true },
      { name: 'Pallof press na polia', sets: 3, reps: '12 cada lado', rest: 45, isTime: false },
    ],
  },
  {
    id: 'C',
    chipLabel: 'C · Qui',
    title: 'Ficha C · Explosão e agilidade (quinta)',
    exercises: [
      { name: 'Arremesso rotacional com bola medicinal', sets: 3, reps: '5 cada lado', rest: 60, isTime: false },
      { name: 'Agachamento com salto', sets: 3, reps: '5', rest: 90, isTime: false },
      { name: 'Saltos laterais (skater jumps)', sets: 3, reps: '6 cada lado', rest: 90, isTime: false },
      { name: 'Deslocamento lateral entre marcações', sets: 4, reps: '15 s', rest: 45, isTime: true },
      { name: 'Avanço rápido com halteres leves', sets: 2, reps: '8 cada perna', rest: 60, isTime: false },
      { name: 'Mountain climber', sets: 3, reps: '30 s', rest: 45, isTime: true },
    ],
  },
  {
    id: 'D',
    chipLabel: 'D · Sex',
    title: 'Ficha D · Resistência e força funcional (sexta)',
    exercises: [
      { name: 'Step-up no banco com halteres', sets: 3, reps: '10 cada perna', rest: 60, isTime: false },
      { name: 'Stiff unilateral com halter', sets: 3, reps: '10 cada perna', rest: 60, isTime: false },
      { name: 'Cadeira extensora', sets: 2, reps: '12', rest: 60, isTime: false },
      { name: 'Face pull na polia', sets: 2, reps: '15', rest: 45, isTime: false },
      { name: 'Abdominal com bola medicinal', sets: 3, reps: '12', rest: 45, isTime: false },
      {
        name: 'Bicicleta ergométrica intervalada',
        sets: 1,
        reps: '12 min (30 s forte / 90 s leve × 4)',
        rest: 0,
        isTime: true,
      },
    ],
  },
  {
    id: 'Livre',
    chipLabel: 'Livre',
    title: 'Treino Livre',
    exercises: [],
  },
];

export function getTemplateById(id) {
  return TEMPLATES.find((t) => t.id === id) || TEMPLATES[0];
}

export function getTemplateLabel(id) {
  if (id === 'Livre') return 'Livre';
  const tpl = TEMPLATES.find((t) => t.id === id);
  return tpl ? `Ficha ${tpl.id}` : String(id || 'Treino');
}

// Seleciona automaticamente: seg A, ter B, qui C, sex D; demais dias A
export function getDefaultTemplateForDate(date = new Date()) {
  const day = date.getDay(); // 0=dom, 1=seg, 2=ter, 3=qua, 4=qui, 5=sex, 6=sab
  if (day === 1) return 'A';
  if (day === 2) return 'B';
  if (day === 4) return 'C';
  if (day === 5) return 'D';
  return 'A';
}

// Cria estado inicial de exercícios editáveis a partir de uma ficha
export function buildFormExercisesFromTemplate(tplId) {
  const tpl = getTemplateById(tplId);
  return tpl.exercises.map((ex) => ({
    name: ex.name,
    target: `${ex.sets} × ${ex.reps}`,
    rest: ex.rest,
    isTime: Boolean(ex.isTime),
    sets: Array.from({ length: ex.sets }, () => ({
      kg: '',
      reps: '',
      done: false,
    })),
  }));
}

// Lista única de nomes de exercícios (fichas + histórico salvo)
export function getAllExerciseNames(workouts = []) {
  const seen = new Map();
  for (const tpl of TEMPLATES) {
    for (const ex of tpl.exercises) {
      const key = ex.name.trim().toLowerCase();
      if (!seen.has(key)) seen.set(key, ex.name.trim());
    }
  }
  for (const w of workouts) {
    if (!w || w.deleted_at || !Array.isArray(w.data)) continue;
    for (const ex of w.data) {
      const name = typeof ex?.name === 'string' ? ex.name.trim() : '';
      if (!name) continue;
      const key = name.toLowerCase();
      if (!seen.has(key)) seen.set(key, name);
    }
  }
  return Array.from(seen.values());
}
