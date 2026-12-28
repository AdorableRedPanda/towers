import type { Scene } from './animation/sequence'
import { defaultWord } from './game'

export const levels = [
    {
        name: 'Первый шаг',
        towerCount: 5,
        word: '-1',
        showGoal: true,
        props: { end: 'pot' },
        finale: ['jump_normal', 'jump_normal', 'jump_normal', 'jump_playful', 'jump_normal', 'jump_normal', 'pot'],
    },
    {
        name: 'Две пары',
        towerCount: 5,
        word: '-1 -3',
        showGoal: false,
        props: { C: 'pot' },
        finale: ['jump_normal', 'jump_playful', 'groom', 'sleep'],
    },
    {
        name: 'Двойной виток',
        towerCount: 5,
        word: '-2 -2 1',
        showGoal: false,
        props: { end: 'pot' },
        finale: ['look', 'jump_playful', 'chase_tail', 'sit'],
    },
    {
        name: 'Встречное движение',
        towerCount: 5,
        word: '1 -3 2 -4',
        showGoal: false,
        props: { B: 'pot', C: 'pot', D: 'pot' },
        finale: ['jump_normal', 'jump_careful', 'pot', 'look', 'jump_playful', 'pot', 'meow', 'sleep'],
    },
    {
        name: 'С края на край',
        towerCount: 5,
        word: '-4 -3 -2 -1 -2',
        showGoal: false,
        props: { end: 'yarn' },
        finale: [
            'jump_careful',
            'jump_normal',
            'jump_playful',
            'jump_normal',
            'jump_playful',
            'jump_normal',
            'yarn',
            'curl',
        ],
    },
    {
        name: 'Клубок',
        towerCount: 5,
        word: defaultWord,
        showGoal: false,
        props: { end: 'pot' },
        finale: ['jump_playful', 'jump_normal', 'jump_normal', 'jump_playful', 'jump_normal', 'look', 'wave', 'sleep'],
    },
] as const satisfies readonly (Scene & { name: string; word: string; showGoal: boolean })[]
