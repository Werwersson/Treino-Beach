// Fichas de treino iniciais e utilitários de catálogo de exercícios

import { getMondayOfCurrentWeekISO, parseISODateLocal, dateToLocalISO } from './utils.js';

export const CYCLE_WEEKS = [
  { week: 1, chipLabel: 'Sem 1 · Base', summary: 'Semana 1 (Base): adaptação técnica, controle e estabilidade.' },
  { week: 2, chipLabel: 'Sem 2 · +Vol', summary: 'Semana 2 (Progressão): aumento de repetições/tempo e volume.' },
  { week: 3, chipLabel: 'Sem 3 · Pico', summary: 'Semana 3 (Pico): maior volume e esforço do ciclo.' },
  { week: 4, chipLabel: 'Sem 4 · Leve', summary: 'Semana 4 (Deload): volume reduzido (~40%) para recuperação.' },
];

export const TEMPLATES = [
  {
    id: 'A',
    chipLabel: 'A · Seg',
    title: 'Ficha A · Força de pernas (segunda)',
    warmup: 'Aquecimento (~10 min): 5 min de bicicleta leve (esforço 4/10) + mobilidade de tornozelo e quadril (90/90) + 2×10 agachamentos sem carga.',
    cooldown: 'Volta à calma (~6 min): 3 min de caminhada leve na esteira (esforço 3/10) + alongamento de quadríceps, posteriores, adutores e panturrilha (30 s cada).',
    exercises: [
      {
        name: 'Agachamento cálice (Goblet) com halter',
        sets: 3,
        reps: '10',
        rest: 90,
        isTime: false,
        effort: '7',
        weeks: {
          1: { sets: 3, reps: '10', rest: 90, effort: '7' },
          2: { sets: 3, reps: '12', rest: 90, effort: '8' },
          3: { sets: 4, reps: '10', rest: 90, effort: '8,5' },
          4: { sets: 2, reps: '8', rest: 90, effort: '6' },
        },
        tip: 'Segure o halter junto ao peito, joelhos alinhados aos pés (sem entrar) e descida controlada de 2–3 s.',
        alt: 'Agachamento sumô com halter entre as pernas.',
      },
      {
        name: 'Afundo búlgaro com halteres',
        sets: 3,
        reps: '8 cada perna',
        rest: 90,
        isTime: false,
        effort: '7,5',
        weeks: {
          1: { sets: 3, reps: '8 cada perna', rest: 90, effort: '7,5' },
          2: { sets: 3, reps: '10 cada perna', rest: 90, effort: '8' },
          3: { sets: 4, reps: '10 cada perna', rest: 90, effort: '8,5' },
          4: { sets: 2, reps: '8 cada perna', rest: 90, effort: '6' },
        },
        tip: 'Apoie o pé de trás no banco do supino reto e empurre o chão pelo meio do pé estabilizando joelho e tornozelo.',
        alt: 'Avanço estático (split squat) com halteres no solo.',
      },
      {
        name: 'Stiff romeno com halteres',
        sets: 3,
        reps: '10',
        rest: 90,
        isTime: false,
        effort: '7',
        weeks: {
          1: { sets: 3, reps: '10', rest: 90, effort: '7' },
          2: { sets: 3, reps: '12', rest: 90, effort: '8' },
          3: { sets: 4, reps: '10', rest: 90, effort: '8,5' },
          4: { sets: 2, reps: '8', rest: 90, effort: '6' },
        },
        tip: 'Empurre o quadril para trás com coluna neutra e halteres rentes às coxas até alongar os posteriores.',
        alt: 'Stiff unilateral com halter.',
      },
      {
        name: 'Cadeira extensora (W4)',
        sets: 3,
        reps: '12',
        rest: 60,
        isTime: false,
        effort: '7,5',
        weeks: {
          1: { sets: 3, reps: '12', rest: 60, effort: '7,5' },
          2: { sets: 3, reps: '14', rest: 60, effort: '8' },
          3: { sets: 4, reps: '12', rest: 60, effort: '8,5' },
          4: { sets: 2, reps: '10', rest: 60, effort: '6' },
        },
        tip: 'Alinhe o joelho ao eixo da W4, suba firme e controle a descida em 2 s sem bater os pesos.',
        alt: 'Agachamento isométrico na parede (wall sit) 3×40 s.',
      },
      {
        name: 'Cadeira abdutora',
        sets: 3,
        reps: '15',
        rest: 45,
        isTime: false,
        effort: '7',
        weeks: {
          1: { sets: 3, reps: '15', rest: 45, effort: '7' },
          2: { sets: 3, reps: '18', rest: 45, effort: '8' },
          3: { sets: 4, reps: '15', rest: 45, effort: '8' },
          4: { sets: 2, reps: '12', rest: 45, effort: '6' },
        },
        tip: 'Pelve firme no banco; abra com potência e segure 1 s no pico antes de retornar devagar.',
        alt: 'Passada lateral em agachamento baixo (peso corporal).',
      },
      {
        name: 'Cadeira adutora',
        sets: 3,
        reps: '15',
        rest: 45,
        isTime: false,
        effort: '7',
        weeks: {
          1: { sets: 3, reps: '15', rest: 45, effort: '7' },
          2: { sets: 3, reps: '18', rest: 45, effort: '8' },
          3: { sets: 4, reps: '15', rest: 45, effort: '8' },
          4: { sets: 2, reps: '12', rest: 45, effort: '6' },
        },
        tip: 'Feche de forma controlada sem arredondar a lombar; fortalece os adutores para freadas na areia.',
        alt: 'Adução isométrica pressionando toalha dobrada entre os joelhos (3×30 s).',
      },
      {
        name: 'Panturrilha unilateral em pé com halter',
        sets: 3,
        reps: '12 cada perna',
        rest: 45,
        isTime: false,
        effort: '7,5',
        weeks: {
          1: { sets: 3, reps: '12 cada perna', rest: 45, effort: '7,5' },
          2: { sets: 3, reps: '15 cada perna', rest: 45, effort: '8' },
          3: { sets: 4, reps: '15 cada perna', rest: 45, effort: '8,5' },
          4: { sets: 2, reps: '12 cada perna', rest: 45, effort: '6' },
        },
        tip: 'Suba ao máximo, segure 1 s no topo e desça devagar mantendo o tornozelo alinhado.',
        alt: 'Panturrilha bilateral em pé com halteres (20 reps).',
      },
    ],
  },
  {
    id: 'B',
    chipLabel: 'B · Ter',
    title: 'Ficha B · Superior, ombros e core (terça)',
    warmup: 'Aquecimento (~9 min): 5 min de elíptico magnético leve (esforço 4/10) + rotação torácica, círculos escapulares e 2×12 elevações Y-T sem carga.',
    cooldown: 'Volta à calma (~6 min): 3 min de bicicleta leve (esforço 3/10) + alongamento de peitoral, ombro posterior, dorsais e coluna torácica (30 s cada).',
    exercises: [
      {
        name: 'Supino reto com halteres',
        sets: 3,
        reps: '10',
        rest: 90,
        isTime: false,
        effort: '7,5',
        weeks: {
          1: { sets: 3, reps: '10', rest: 90, effort: '7,5' },
          2: { sets: 3, reps: '12', rest: 90, effort: '8' },
          3: { sets: 4, reps: '10', rest: 90, effort: '8,5' },
          4: { sets: 2, reps: '8', rest: 90, effort: '6' },
        },
        tip: 'Encaixe as escápulas no banco e desça com cotovelos a ~45° do tronco para proteger o ombro.',
        alt: 'Supino reto unilateral alternado com halteres.',
      },
      {
        name: 'Remada unilateral com halter no banco',
        sets: 3,
        reps: '10 cada braço',
        rest: 75,
        isTime: false,
        effort: '7,5',
        weeks: {
          1: { sets: 3, reps: '10 cada braço', rest: 75, effort: '7,5' },
          2: { sets: 3, reps: '12 cada braço', rest: 75, effort: '8' },
          3: { sets: 4, reps: '10 cada braço', rest: 75, effort: '8,5' },
          4: { sets: 2, reps: '8 cada braço', rest: 75, effort: '6' },
        },
        tip: 'Apoie mão e joelho no banco de supino reto e puxe o halter em direção ao quadril sem girar o tronco.',
        alt: 'Remada curvada bilateral com halteres.',
      },
      {
        name: 'Desenvolvimento unilateral em pé com halter',
        sets: 3,
        reps: '8 cada braço',
        rest: 75,
        isTime: false,
        effort: '7',
        weeks: {
          1: { sets: 3, reps: '8 cada braço', rest: 75, effort: '7' },
          2: { sets: 3, reps: '10 cada braço', rest: 75, effort: '8' },
          3: { sets: 4, reps: '10 cada braço', rest: 75, effort: '8,5' },
          4: { sets: 2, reps: '8 cada braço', rest: 75, effort: '6' },
        },
        tip: 'Contraia abdômen e glúteos para não arquear a lombar; empurre no plano escapular (ligeiramente à frente da orelha).',
        alt: 'Desenvolvimento sentado bilateral com halteres no banco.',
      },
      {
        name: 'Crucifixo inverso inclinado com halteres',
        sets: 3,
        reps: '12',
        rest: 60,
        isTime: false,
        effort: '7',
        weeks: {
          1: { sets: 3, reps: '12', rest: 60, effort: '7' },
          2: { sets: 3, reps: '15', rest: 60, effort: '7,5' },
          3: { sets: 4, reps: '15', rest: 60, effort: '8' },
          4: { sets: 2, reps: '12', rest: 60, effort: '6' },
        },
        tip: 'Tronco inclinado com coluna neutra; abra guiando pelos cotovelos e aproxime as escápulas sem tranco.',
        alt: 'Elevação Y-T deitado de bruços (peso corporal ou halteres leves).',
      },
      {
        name: 'Rotação externa de ombro deitado de lado com halter',
        sets: 3,
        reps: '12 cada braço',
        rest: 45,
        isTime: false,
        effort: '6',
        weeks: {
          1: { sets: 3, reps: '12 cada braço', rest: 45, effort: '6' },
          2: { sets: 3, reps: '15 cada braço', rest: 45, effort: '6,5' },
          3: { sets: 3, reps: '15 cada braço', rest: 45, effort: '7' },
          4: { sets: 2, reps: '12 cada braço', rest: 45, effort: '5' },
        },
        tip: 'Deitado de lado no banco ou solo, cole o cotovelo na lateral do tronco (90°) e gire devagar protegendo o manguito.',
        alt: 'Rotação externa em pé com controle lento e foco escapular.',
      },
      {
        name: 'Prancha com toque no ombro',
        sets: 3,
        reps: '30 s',
        rest: 45,
        isTime: true,
        effort: '7',
        weeks: {
          1: { sets: 3, reps: '30 s', rest: 45, effort: '7' },
          2: { sets: 3, reps: '40 s', rest: 45, effort: '7,5' },
          3: { sets: 4, reps: '40 s', rest: 45, effort: '8' },
          4: { sets: 2, reps: '30 s', rest: 45, effort: '6' },
        },
        tip: 'Afaste levemente os pés para base firme e trave o quadril para não balançar ao tocar o ombro oposto.',
        alt: 'Prancha isométrica tradicional nos antebraços.',
      },
      {
        name: 'Torção russa (Russian twist) com halter',
        sets: 3,
        reps: '16 (8 cada lado)',
        rest: 45,
        isTime: false,
        effort: '7',
        weeks: {
          1: { sets: 3, reps: '16 (8 cada lado)', rest: 45, effort: '7' },
          2: { sets: 3, reps: '20 (10 cada lado)', rest: 45, effort: '7,5' },
          3: { sets: 4, reps: '20 (10 cada lado)', rest: 45, effort: '8' },
          4: { sets: 2, reps: '14 (7 cada lado)', rest: 45, effort: '6' },
        },
        tip: 'Peito aberto e coluna longa; gire ombros e tronco em bloco (calcanhares no chão se precisar de mais controle).',
        alt: 'Lenhador diagonal controlado com halter.',
      },
    ],
  },
  {
    id: 'C',
    chipLabel: 'C · Qui',
    title: 'Ficha C · Explosão e agilidade (quinta)',
    warmup: 'Aquecimento (~10 min): 5 min de esteira (caminhada rápida/trote leve, esforço 4–5/10) + mobilidade de tornozelo e quadril + 2×10 passadas laterais curtas + 2×5 saltos baixos silenciosos.',
    cooldown: 'Volta à calma (~6 min): 3 min de caminhada leve na esteira (esforço 3/10) + alongamento de panturrilha, flexores de quadril, glúteo e lombar (30 s cada).',
    exercises: [
      {
        name: 'Agachamento com salto',
        sets: 3,
        reps: '5',
        rest: 90,
        isTime: false,
        effort: '7',
        weeks: {
          1: { sets: 3, reps: '5', rest: 90, effort: '7' },
          2: { sets: 4, reps: '5', rest: 90, effort: '8' },
          3: { sets: 4, reps: '6', rest: 90, effort: '8,5' },
          4: { sets: 2, reps: '4', rest: 90, effort: '6' },
        },
        tip: 'Salte alto usando os braços e aterrisse suave ("freando" por 1 s com joelhos alinhados como na areia).',
        alt: 'Salto vertical curto (countermovement) com foco na aterrissagem.',
      },
      {
        name: 'Saltos laterais (skater jumps) com pausa',
        sets: 3,
        reps: '6 cada lado',
        rest: 75,
        isTime: false,
        effort: '7,5',
        weeks: {
          1: { sets: 3, reps: '6 cada lado', rest: 75, effort: '7,5' },
          2: { sets: 4, reps: '6 cada lado', rest: 75, effort: '8' },
          3: { sets: 4, reps: '8 cada lado', rest: 75, effort: '8,5' },
          4: { sets: 2, reps: '5 cada lado', rest: 75, effort: '6' },
        },
        tip: 'Impulsione lateralmente de uma perna para a outra e estabilize 1 s em um pé só sem deixar o joelho cair para dentro.',
        alt: 'Passo lateral rápido com parada unilateral isométrica (sem salto).',
      },
      {
        name: 'Avanço com salto alternado',
        sets: 3,
        reps: '4 cada perna',
        rest: 75,
        isTime: false,
        effort: '7,5',
        weeks: {
          1: { sets: 3, reps: '4 cada perna', rest: 75, effort: '7,5' },
          2: { sets: 3, reps: '6 cada perna', rest: 75, effort: '8' },
          3: { sets: 4, reps: '6 cada perna', rest: 75, effort: '8,5' },
          4: { sets: 2, reps: '4 cada perna', rest: 75, effort: '6' },
        },
        tip: 'Tronco ereto, troca rápida no ar e absorção suave com os dois joelhos flexionados.',
        alt: 'Avanço dinâmico alternado sem salto (peso corporal ou halteres leves).',
      },
      {
        name: 'Lenhador diagonal explosivo (Woodchopper) com halter',
        sets: 3,
        reps: '8 cada lado',
        rest: 60,
        isTime: false,
        effort: '7',
        weeks: {
          1: { sets: 3, reps: '8 cada lado', rest: 60, effort: '7' },
          2: { sets: 3, reps: '10 cada lado', rest: 60, effort: '7,5' },
          3: { sets: 4, reps: '10 cada lado', rest: 60, effort: '8' },
          4: { sets: 2, reps: '6 cada lado', rest: 60, effort: '6' },
        },
        tip: 'Gire o pé de trás e transfira energia do quadril para o tronco acelerando na diagonal e freando no topo com o core.',
        alt: 'Rotação explosiva curta em pé segurando halter junto ao peito.',
      },
      {
        name: 'Deslocamento lateral rápido (shuttle curto)',
        sets: 4,
        reps: '15 s',
        rest: 45,
        isTime: true,
        effort: '8',
        weeks: {
          1: { sets: 4, reps: '15 s', rest: 45, effort: '8' },
          2: { sets: 4, reps: '20 s', rest: 45, effort: '8,5' },
          3: { sets: 5, reps: '20 s', rest: 45, effort: '9' },
          4: { sets: 3, reps: '15 s', rest: 45, effort: '6,5' },
        },
        tip: 'Centro de gravidade baixo (quadril flexionado), passada lateral sem cruzar os pés em 3–4 m.',
        alt: 'Tiros curtos de 15–20 s de alta cadência no elíptico magnético.',
      },
      {
        name: 'Tiros curtos na esteira',
        sets: 6,
        reps: '15 s',
        rest: 45,
        isTime: true,
        effort: '8',
        weeks: {
          1: { sets: 6, reps: '15 s', rest: 45, effort: '8' },
          2: { sets: 7, reps: '15 s', rest: 45, effort: '8,5' },
          3: { sets: 8, reps: '15 s', rest: 45, effort: '9' },
          4: { sets: 4, reps: '15 s', rest: 45, effort: '6,5' },
        },
        tip: 'Use inclinação leve (2–4%) ou velocidade rápida segura; mantenha passada ativa e apoie nas barras laterais na pausa.',
        alt: 'Tiros de 15 s na bicicleta ergométrica com carga média-alta.',
      },
    ],
  },
  {
    id: 'D',
    chipLabel: 'D · Sex',
    title: 'Ficha D · Resistência e força funcional (sexta)',
    warmup: 'Aquecimento (~9 min): 5 min de elíptico magnético ou esteira leve (esforço 4/10) + mobilidade de ombro/quadril + 2×10 pontes de glúteo no solo.',
    cooldown: 'Volta à calma (~6 min): 3 min de bicicleta ou elíptico bem leve (esforço 3/10) + alongamento de quadril, posteriores, ombros e peitoral (30 s cada).',
    exercises: [
      {
        name: 'Step-up no banco com halteres',
        sets: 3,
        reps: '10 cada perna',
        rest: 60,
        isTime: false,
        effort: '7',
        weeks: {
          1: { sets: 3, reps: '10 cada perna', rest: 60, effort: '7' },
          2: { sets: 3, reps: '12 cada perna', rest: 60, effort: '7,5' },
          3: { sets: 4, reps: '12 cada perna', rest: 60, effort: '8' },
          4: { sets: 2, reps: '8 cada perna', rest: 60, effort: '6' },
        },
        tip: 'Use o banco de supino reto firme, suba empurrando só com a perna de cima (sem impulso da de trás) e controle a descida.',
        alt: 'Avanço andando (walking lunge) com halteres.',
      },
      {
        name: 'Stiff unilateral com halter',
        sets: 3,
        reps: '8 cada perna',
        rest: 60,
        isTime: false,
        effort: '7',
        weeks: {
          1: { sets: 3, reps: '8 cada perna', rest: 60, effort: '7' },
          2: { sets: 3, reps: '10 cada perna', rest: 60, effort: '7,5' },
          3: { sets: 4, reps: '10 cada perna', rest: 60, effort: '8' },
          4: { sets: 2, reps: '8 cada perna', rest: 60, effort: '6' },
        },
        tip: 'Mantenha o quadril nivelado sem abrir a bacia; joelho de apoio destravado trabalhando equilíbrio de tornozelo.',
        alt: 'Stiff romeno bilateral com halteres.',
      },
      {
        name: 'Flexão de braço com rotação em T',
        sets: 3,
        reps: '8 (4 cada lado)',
        rest: 60,
        isTime: false,
        effort: '7',
        weeks: {
          1: { sets: 3, reps: '8 (4 cada lado)', rest: 60, effort: '7' },
          2: { sets: 3, reps: '10 (5 cada lado)', rest: 60, effort: '7,5' },
          3: { sets: 4, reps: '12 (6 cada lado)', rest: 60, effort: '8' },
          4: { sets: 2, reps: '8 (4 cada lado)', rest: 60, effort: '6' },
        },
        tip: 'Cotovelos a ~45° na flexão; ao subir, gire tronco e quadril juntos abrindo o braço para o teto com escápula firme.',
        alt: 'Flexão com mãos apoiadas no banco do supino reto.',
      },
      {
        name: 'Remada curvada com halteres',
        sets: 3,
        reps: '12',
        rest: 60,
        isTime: false,
        effort: '7',
        weeks: {
          1: { sets: 3, reps: '12', rest: 60, effort: '7' },
          2: { sets: 3, reps: '14', rest: 60, effort: '7,5' },
          3: { sets: 4, reps: '14', rest: 60, effort: '8' },
          4: { sets: 2, reps: '10', rest: 60, effort: '6' },
        },
        tip: 'Tronco inclinado a ~45° com abdômen firme; puxe os halteres na direção do umbigo e segure 1 s no alto.',
        alt: 'Remada unilateral apoiado no banco com halter.',
      },
      {
        name: 'Saltitos elásticos no lugar (Pogo jumps)',
        sets: 3,
        reps: '25 s',
        rest: 45,
        isTime: true,
        effort: '7',
        weeks: {
          1: { sets: 3, reps: '25 s', rest: 45, effort: '7' },
          2: { sets: 3, reps: '30 s', rest: 45, effort: '7,5' },
          3: { sets: 4, reps: '35 s', rest: 45, effort: '8' },
          4: { sets: 2, reps: '20 s', rest: 45, effort: '5,5' },
        },
        tip: 'Saltos curtos e rápidos pelas pontas dos pés, mantendo tornozelos firmes e absorção macia sem bater calcanhares.',
        alt: 'Polichinelo contínuo.',
      },
      {
        name: 'Prancha lateral (isometria)',
        sets: 3,
        reps: '25 s cada lado',
        rest: 45,
        isTime: true,
        effort: '7',
        weeks: {
          1: { sets: 3, reps: '25 s cada lado', rest: 45, effort: '7' },
          2: { sets: 3, reps: '30 s cada lado', rest: 45, effort: '7,5' },
          3: { sets: 4, reps: '35 s cada lado', rest: 45, effort: '8' },
          4: { sets: 2, reps: '20 s cada lado', rest: 45, effort: '5,5' },
        },
        tip: 'Cotovelo alinhado sob o ombro; mantenha cabeça, quadril e tornozelos em linha reta sem deixar o quadril cair.',
        alt: 'Prancha lateral com joelhos apoiados no solo.',
      },
      {
        name: 'Bicicleta ou Elíptico intervalado (30 s forte / 60 s leve)',
        sets: 4,
        reps: '90 s',
        rest: 0,
        isTime: true,
        effort: '7,5',
        weeks: {
          1: { sets: 4, reps: '90 s (30 s forte / 60 s leve)', rest: 0, effort: '7,5' },
          2: { sets: 5, reps: '90 s (30 s forte / 60 s leve)', rest: 0, effort: '8' },
          3: { sets: 6, reps: '90 s (30 s forte / 60 s leve)', rest: 0, effort: '8,5' },
          4: { sets: 3, reps: '90 s (30 s mod. / 60 s leve)', rest: 0, effort: '6' },
        },
        tip: 'Cadência alta e carga média nos 30 s fortes; nos 60 s leves reduza a carga para recuperar sem parar.',
        alt: 'Caminhada inclinada forte / trote intervalado na esteira.',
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

export function getCycleWeekInfo(week = 1) {
  const num = Number(week);
  return CYCLE_WEEKS.find((w) => w.week === num) || CYCLE_WEEKS[0];
}

export function computeCycleWeek(cycleStartISO, refDate = new Date()) {
  const startDt = parseISODateLocal(cycleStartISO);
  if (!startDt) return 1;
  const startMondayISO = getMondayOfCurrentWeekISO(startDt);
  const refMondayISO = getMondayOfCurrentWeekISO(refDate);
  const startMonday = parseISODateLocal(startMondayISO);
  const refMonday = parseISODateLocal(refMondayISO);
  if (!startMonday || !refMonday) return 1;
  const diffDays = Math.round((refMonday.getTime() - startMonday.getTime()) / 86400000);
  if (diffDays <= 0) return 1;
  const weeksElapsed = Math.floor(diffDays / 7);
  return (weeksElapsed % 4) + 1;
}

export function getCycleStartDateForWeek(week = 1, refDate = new Date()) {
  const weekNum = [1, 2, 3, 4].includes(Number(week)) ? Number(week) : 1;
  const refMondayISO = getMondayOfCurrentWeekISO(refDate);
  const dt = parseISODateLocal(refMondayISO) || new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate());
  dt.setDate(dt.getDate() - (weekNum - 1) * 7);
  return dateToLocalISO(dt);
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

// Cria estado inicial de exercícios editáveis a partir de uma ficha e semana do ciclo (1 a 4)
export function buildFormExercisesFromTemplate(tplId, week = 1) {
  const tpl = getTemplateById(tplId);
  const weekNum = [1, 2, 3, 4].includes(Number(week)) ? Number(week) : 1;
  return tpl.exercises.map((ex) => {
    const spec = ex.weeks?.[weekNum] || ex;
    const setsCount = Number(spec.sets) || Number(ex.sets) || 3;
    const repsLabel = spec.reps ?? ex.reps ?? '10';
    const restSec = spec.rest ?? ex.rest ?? 60;
    const effort = spec.effort ?? ex.effort ?? '';
    return {
      name: ex.name,
      target: `${setsCount} × ${repsLabel}`,
      rest: restSec,
      isTime: Boolean(ex.isTime),
      effort,
      tip: ex.tip || '',
      alt: ex.alt || '',
      sets: Array.from({ length: setsCount }, () => ({
        kg: '',
        reps: '',
        done: false,
      })),
    };
  });
}

// Cria estado editável a partir de um treino já salvo no histórico
export function buildFormExercisesFromSavedWorkout(savedExercises = []) {
  const metaByName = new Map();
  for (const tpl of TEMPLATES) {
    for (const ex of tpl.exercises) {
      const key = ex.name.trim().toLowerCase();
      if (!metaByName.has(key)) metaByName.set(key, ex);
    }
  }

  return savedExercises.map((ex) => {
    const name = String(ex?.name || '').trim();
    const meta = metaByName.get(name.toLowerCase());
    const rawSets = Array.isArray(ex?.sets) && ex.sets.length > 0 ? ex.sets : [{ kg: 0, reps: 0, done: false }];
    return {
      name,
      target: ex?.target || '',
      rest: Number(ex?.rest) || 0,
      isTime: Boolean(ex?.isTime),
      effort: meta?.effort || '',
      tip: meta?.tip || '',
      alt: meta?.alt || '',
      sets: rawSets.map((s) => ({
        kg: Number(s?.kg) > 0 ? String(s.kg) : '',
        reps: Number(s?.reps) > 0 ? String(s.reps) : '',
        done: Boolean(s?.done),
      })),
    };
  });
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
