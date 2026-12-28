import type { Scene } from './animation/sequence'
import { colors } from './config'
import { setupEditor } from './editor'
import { createLevel, goalFor, type Level, type Row } from './game'
import { levels } from './levels'
import { element } from './required'

const menu = element<HTMLElement>('#menu')
const game = element('main')
const nextButton = element<HTMLButtonElement>('#next')
const builtIn = levels.map(({ name, word, towerCount, showGoal }) => ({
    name,
    goal: showGoal ? goalFor(towerCount) : null,
    level: createLevel(word, towerCount),
}))
const goalLabel = element<HTMLElement>('#goal')
function showGoal(target: Row | null) {
    goalLabel.hidden = target === null
    goalLabel.textContent = 'Цель'
    if (!target) {
        return
    }
    for (const tower of target) {
        const chip = document.createElement('span')
        chip.style.backgroundColor = `#${colors[tower.id].toString(16)}`
        chip.textContent = `${tower.id} ${tower.height}`
        goalLabel.append(chip)
    }
}

function customScene(towerCount: number): Scene {
    const jumps = Array.from({ length: towerCount + 1 }, (_, i) =>
        i === Math.floor((towerCount + 1) / 2) ? ('jump_playful' as const) : ('jump_normal' as const),
    )
    return { towerCount, props: { end: 'pot' }, finale: [...jumps, 'pot'] }
}

export function setupMenu(onStart: (level: Level, scene: Scene) => void, onExit: () => void) {
    let levelIndex = -1
    function startLevel(next: Level, index = -1) {
        levelIndex = index
        menu.hidden = true
        game.hidden = false
        element('#title').textContent = builtIn[index]?.name ?? 'Свой уровень'
        showGoal(builtIn[index]?.goal ?? null)
        nextButton.textContent = index >= 0 && index + 1 < builtIn.length ? 'Дальше →' : 'В меню →'
        onStart(next, levels[index] ?? customScene(next.towerCount))
    }
    function showMenu() {
        onExit()
        game.hidden = true
        menu.hidden = false
    }
    const list = element('#levels')
    builtIn.forEach(({ name, level }, index) => {
        const button = document.createElement('button')
        const number = document.createElement('small')
        number.textContent = String(index + 1).padStart(2, '0')
        const preview = document.createElement('span')
        preview.className = 'skyline'
        preview.setAttribute('aria-hidden', 'true')
        for (const { id, height } of level.initial) {
            const tower = document.createElement('i')
            tower.style.height = `${8 + height * 11}%`
            tower.style.backgroundColor = `#${colors[id].toString(16)}`
            preview.append(tower)
        }
        button.append(preview, number, name)
        button.onclick = () => startLevel(level, index)
        list.append(button)
    })
    element<HTMLButtonElement>('#back').onclick = showMenu
    nextButton.onclick = () => {
        const next = builtIn[levelIndex + 1]
        if (levelIndex >= 0 && next) {
            startLevel(next.level, levelIndex + 1)
            return
        }
        showMenu()
    }

    setupEditor((next) => startLevel(next))
}
