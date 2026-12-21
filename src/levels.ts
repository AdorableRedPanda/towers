import type { Scene } from './animation/sequence'
import { defaultWord, goal, type Row } from './game'

export const levels = [
    {
        name: 'Первый шаг',
        word: '-1',
        goal,
        props: { end: 'pot' },
        finale: ['jump_normal', 'jump_normal', 'jump_normal', 'jump_playful', 'jump_normal', 'jump_normal', 'pot'],
    },
    {
        name: 'Две пары',
        word: '-1 -3',
        goal: null,
        props: { C: 'pot' },
        finale: ['jump_normal', 'jump_playful', 'groom', 'sleep'],
    },
    {
        name: 'Двойной виток',
        word: '-2 -2 1',
        goal: null,
        props: { end: 'pot' },
        finale: ['look', 'jump_playful', 'chase_tail', 'sit'],
    },
    {
        name: 'Встречное движение',
        word: '1 -3 2 -4',
        goal: null,
        props: { B: 'pot', C: "pot", D: 'pot' },
        finale: ['jump_normal', 'jump_careful', 'pot', 'look', 'jump_playful', 'pot', 'meow', 'sleep'],
    },
    {
        name: 'С края на край',
        word: '-4 -3 -2 -1 -2',
        goal: null,
        props: { end: 'yarn' },
        finale: ['jump_careful', 'jump_normal', 'jump_playful', 'jump_normal', 'jump_playful', 'jump_normal', 'yarn', 'curl'],
    },
    {
        name: 'Клубок',
        word: defaultWord,
        goal: null,
        props: { end: 'pot' },
        finale: ['jump_playful', 'jump_normal', 'jump_normal', 'jump_playful', 'jump_normal', 'look', 'wave', 'sleep'],
    },
] as const satisfies readonly (Scene & { name: string; word: string; goal: Row | null })[]
