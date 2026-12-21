import type { Script } from './animation/sequence'
import { defaultWord, goal, type Row } from './game'

export const levels = [
    {
        name: 'Первый шаг',
        word: '-1',
        goal,
        finale: ['jump_normal', 'jump_normal', 'jump_normal', 'jump_playful', 'jump_normal', 'jump_normal', 'pot'],
    },
    {
        name: 'Две пары',
        word: '-1 -3',
        goal: null,
        finale: ['jump_normal', 'jump_playful', 'groom', 'jump_normal', 'sleep'],
    },
    {
        name: 'Двойной виток',
        word: '-2 -2 1',
        goal: null,
        finale: ['look', 'jump_careful', 'jump_playful', 'chase_tail', 'sit'],
    },
    {
        name: 'Встречное движение',
        word: '1 -3 2 -4',
        goal: null,
        finale: ['jump_normal', 'jump_careful', 'yarn', 'look', 'jump_playful', 'meow'],
    },
    {
        name: 'С края на край',
        word: '-4 -3 -2 -1 -2',
        goal: null,
        finale: ['jump_careful', 'jump_normal', 'jump_playful', 'jump_normal', 'jump_playful', 'jump_normal', 'curl'],
    },
    {
        name: 'Клубок',
        word: defaultWord,
        goal: null,
        finale: [
            'jump_playful',
            'jump_normal',
            'jump_normal',
            'jump_playful',
            'jump_normal',
            'jump_careful',
            'yarn',
            'wave',
        ],
    },
] as const satisfies readonly { name: string; word: string; goal: Row | null; finale: Script }[]
