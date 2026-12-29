import type { Scene } from './animation/sequence'
import { defaultWord } from './game'

interface LevelDefinition extends Scene {
    name: string
    word: string
    showGoal: boolean
}

export const levels = [
    {
        name: 'Первый шаг',
        towerCount: 3,
        word: '-1',
        showGoal: true,
        props: { end: 'pot' },
        finale: ['jump_normal', 'jump_normal', 'jump_playful', 'jump_normal', 'pot', 'sit'],
    },
    {
        name: 'Две пары',
        towerCount: 4,
        word: '-1 -3',
        showGoal: false,
        props: { C: 'pot' },
        finale: ['jump_normal', 'jump_playful', 'groom', 'sleep'],
    },
    {
        name: 'Двойной виток',
        towerCount: 4,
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
        finale: ['jump_normal', 'jump_careful', 'pot', 'meow', 'jump_playful', 'pot', 'sleep'],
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
            'lick_paw',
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
    {
        name: 'Сокращение',
        towerCount: 5,
        word: '2 1 2 -1 -2  -3 -4 -3 4 3  1 2 1 -2 -1  2 3 2 -3 -2',
        showGoal: false,
        props: { A: 'yarn' },
        finale: ['shake', 'pounce', 'jump_yarn', 'look_down', 'jump_normal', 'lick_paw'],
    },
    {
        name: 'На своих местах',
        towerCount: 5,
        word: '-3 -4 -4 -3 -2 -1 -1 -2',
        showGoal: false,
        props: { A: 'pot', C: 'yarn', E: 'pot' },
        finale: ['jump_normal', 'jump_careful', 'jump_playful', 'yarn', 'chase_tail'],
    },
    {
        name: 'Зеркало',
        towerCount: 6,
        word: '1 2 1 2 2 -5 -4 -5 -4 -4',
        showGoal: false,
        props: { B: 'yarn', E: 'yarn' },
        finale: ['jump_normal', 'jump_playful', 'yarn', 'jump_careful', 'jump_normal', 'jump_playful', 'yarn', 'wave'],
    },
    {
        name: 'Полуоборот',
        towerCount: 6,
        word: '1 2 3 4 5 1 2 3 4 1 2 3 1 2 1',
        showGoal: false,
        props: { A: 'pot', end: 'pot' },
        finale: [
            'jump_normal',
            'pot',
            'jump_playful',
            'jump_normal',
            'jump_normal',
            'jump_normal',
            'jump_playful',
            'pounce',
            'jump_pot',
        ],
    },
    {
        name: 'Полный оборот',
        towerCount: 5,
        word: '1 2 3 4 1 2 3 4 1 2 3 4 1 2 3 4 1 2 3 4',
        showGoal: false,
        props: { B: 'yarn' },
        finale: ['jump_playful', 'pounce', 'jump_yarn', 'look_down', 'jump_up', 'jump_up', 'sleep'],
    },
    {
        name: 'Ложный порядок',
        towerCount: 6,
        word: '-2 -1 -3 -2 -4 -3 -3 -4 -4 -4 -4 -3 -5 -4',
        showGoal: true,
        props: {},
        finale: ['knead', 'jump_normal', 'stretch', 'sleep'],
    },
] as const satisfies readonly LevelDefinition[]
