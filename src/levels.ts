import { defaultWord, goal } from './game'

export const levels = [
    { name: 'Первый шаг', word: '-1', goal },
    { name: 'Две пары', word: '-1 -3', goal: null },
    { name: 'Двойной виток', word: '-2 -2 1', goal: null },
    { name: 'Встречное движение', word: '1 -3 2 -4', goal: null },
    { name: 'С края на край', word: '-4 -3 -2 -1 -2', goal: null },
    { name: 'Клубок', word: defaultWord, goal: null },
] as const
