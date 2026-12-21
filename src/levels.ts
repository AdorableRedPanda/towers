import type { Script } from './animation/sequence'
import { defaultWord, goal, type Row } from './game'

export const levels = [
    {
        name: 'Первый шаг',
        word: '-1',
        goal,
        finale: ['jumpNormal', 'jumpNormal', 'jumpFast', 'jumpFast', 'jumpHigh', 'jumpNormal', 'pot'],
    },
    {
        name: 'Две пары',
        word: '-1 -3',
        goal: null,
        finale: ['jumpFast', 'jumpPlayful', 'groom', 'jumpNormal', 'sleep'],
    },
    { name: 'Двойной виток', word: '-2 -2 1', goal: null, finale: ['look', 'jumpCareful', 'jumpHigh', 'wave', 'sit'] },
    {
        name: 'Встречное движение',
        word: '1 -3 2 -4',
        goal: null,
        finale: ['jumpNormal', 'jumpFast', 'yarn', 'look', 'jumpPlayful', 'meow'],
    },
    {
        name: 'С края на край',
        word: '-4 -3 -2 -1 -2',
        goal: null,
        finale: ['jumpCareful', 'jumpFast', 'jumpFast', 'jumpHigh', 'jumpPlayful', 'jumpNormal', 'curl'],
    },
    {
        name: 'Клубок',
        word: defaultWord,
        goal: null,
        finale: ['jumpPlayful', 'jumpHigh', 'jumpNormal', 'jumpFast', 'jumpFast', 'jumpCareful', 'yarn', 'wave'],
    },
] as const satisfies readonly { name: string; word: string; goal: Row | null; finale: Script }[]
