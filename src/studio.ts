import { type Action, actions, type Props, type Script, sequence } from './animation/sequence'
import { goalFor } from './game'
import { levels } from './levels'
import { celebrate, isPlaying, setupIdle, stopFinale, togglePause } from './playback'
import { clearOverlay, drawBoard, observeBoard, paint } from './renderer'
import { element } from './required'

function button(text: string, click: () => void, title = text) {
    const item = document.createElement('button')
    item.type = 'button'
    item.textContent = text
    item.title = title
    item.setAttribute('aria-label', title)
    item.onclick = click
    return item
}

// Standalone previews have no level to supply the scenery.
function previewScene(towerCount: number, finale: Script, props: Props = {}, startStep = 0) {
    const preview = { ...props }
    const { platforms, cues } = sequence(finale, towerCount, startStep)
    const used = new Set<number>()
    for (const { target, destination } of cues) {
        if (!target) {
            continue
        }
        if (used.has(destination)) {
            throw new RangeError(`На платформе ${platforms[destination]} предмет уже сбит.`)
        }
        used.add(destination)
        preview[platforms[destination]] = target
    }
    return { towerCount, finale, props: preview }
}

function setupStudio() {
    const preset = element<HTMLSelectElement>('#preset')
    const list = element('#sequence')
    const play = element<HTMLButtonElement>('#playScene')
    const pause = element<HTMLButtonElement>('#pauseScene')
    const status = element('#sceneStatus')
    const copy = element<HTMLButtonElement>('#copyScene')
    const draft: Action[] = [...levels[1].finale]
    let towerCount: number = levels[1].towerCount
    let props: Props = levels[1].props
    const jumps = new Map<HTMLButtonElement, number>()
    function draw() {
        if (isPlaying()) {
            paint()
            return
        }
        drawBoard(goalFor(towerCount), undefined, { active: -1, offsets: [], choices: [] })
        clearOverlay()
    }
    function highlight(index: number) {
        for (const [i, row] of Array.from(list.children).entries()) {
            row.classList.toggle('now', i === index)
            if (i === index) {
                row.scrollIntoView({ block: 'nearest' })
                status.textContent = actions[draft[i]].label
            }
        }
    }
    function reset() {
        let issue = ''
        try {
            stopFinale(preset.value ? { towerCount, finale: draft, props } : previewScene(towerCount, draft, props))
        } catch (error) {
            if (!(error instanceof RangeError)) {
                throw error
            }
            issue = error.message
            stopFinale({ towerCount, finale: [], props })
        }
        highlight(-1)
        status.textContent = ''
        play.textContent = '▶ Смотреть'
        pause.disabled = true
        pause.textContent = 'Пауза'
        draw()
        return issue
    }
    function edit(index = -1) {
        preset.value = ''
        render()
        if (index >= 0) {
            list.children[index]?.scrollIntoView({ block: 'nearest' })
        }
    }
    function move(index: number, by: number) {
        const target = index + by
        const [id] = draft.splice(index, 1)
        draft.splice(target, 0, id)
        edit(target)
    }
    function render() {
        const issue = reset()
        const plan = sequence(issue ? [] : draft, towerCount)
        const summary = element('#summary')
        summary.textContent = issue || `Прыжков: ${plan.jumps} · ${plan.duration.toFixed(1)} с`
        summary.classList.toggle('error', !!issue)
        for (const [button, direction] of jumps) {
            const next = plan.steps + direction
            button.disabled = !!issue || next < 0 || next >= plan.platforms.length
        }
        play.disabled = copy.disabled = !draft.length || !!issue
        list.replaceChildren()
        if (!draft.length) {
            list.textContent = 'Добавьте действия из списка выше.'
        }
        draft.forEach((id, i) => {
            const row = document.createElement('li')
            const name = actions[id].label
            row.dataset.kind = actions[id].kind
            const label = button(name, () => watch(i), `Посмотреть отдельно · ${name}`)
            label.className = 'preview-action'
            const up = button('↑', () => move(i, -1), `Выше · ${name}`)
            const down = button('↓', () => move(i, 1), `Ниже · ${name}`)
            up.disabled = i === 0
            down.disabled = i === draft.length - 1
            row.append(
                label,
                up,
                down,
                button(
                    '×',
                    () => {
                        draft.splice(i, 1)
                        edit()
                    },
                    `Удалить · ${name}`,
                ),
            )
            list.append(row)
        })
    }
    const categories = { jump: 'Прыжки', gesture: 'Жесты', prop: 'Предметы', rest: 'Отдых' }
    for (const [kind, name] of Object.entries(categories)) {
        const block = document.createElement('div')
        const heading = document.createElement('strong')
        heading.textContent = name
        block.append(heading)
        for (const id of Object.keys(actions) as Action[]) {
            const action = actions[id]
            if (action.kind !== kind) {
                continue
            }
            const add = button(
                action.label,
                () => {
                    draft.push(id)
                    edit(draft.length - 1)
                },
                `Добавить · ${action.label}`,
            )
            if (action.kind === 'jump') {
                jumps.set(add, action.direction)
            }
            block.append(add)
        }
        element('#library').append(block)
    }
    preset.add(new Option('Свой сценарий', ''))
    levels.forEach(({ name }, i) => {
        preset.add(new Option(name, String(i)))
    })
    preset.value = '1'
    preset.onchange = () => {
        const level = preset.value ? levels[Number(preset.value)] : undefined
        towerCount = level?.towerCount ?? towerCount
        props = level?.props ?? {}
        const script = level?.finale ?? []
        draft.splice(0, draft.length, ...script)
        render()
    }
    element('#clearScene').onclick = () => {
        props = {}
        draft.length = 0
        edit()
    }
    function watch(only?: number) {
        reset()
        if (only !== undefined) {
            const startStep = draft[only] === 'jump_up' ? 1 : 0
            stopFinale(previewScene(towerCount, [draft[only]], {}, startStep), startStep)
        }
        pause.disabled = false
        play.textContent = '↻ Заново'
        void celebrate(
            (failed) => {
                highlight(-1)
                status.textContent = failed ? 'Не удалось загрузить котика' : 'Готово'
                pause.disabled = true
            },
            (index) => highlight(only ?? index),
        )
    }
    play.onclick = () => watch()
    pause.onclick = () => {
        pause.textContent = togglePause() ? 'Продолжить' : 'Пауза'
    }
    element('#stopScene').onclick = reset
    copy.onclick = async () => {
        const text = JSON.stringify(draft)
        try {
            await navigator.clipboard.writeText(text)
            copy.textContent = 'Скопировано'
            window.setTimeout(() => {
                copy.textContent = 'Скопировать массив'
            }, 1400)
        } catch {
            window.prompt('Массив finale', text)
        }
    }
    render()
    observeBoard(draw)
    setupIdle(
        () => true,
        () => false,
    )
}
setupStudio()
