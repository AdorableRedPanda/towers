import * as T from 'three'
import type { Move } from './braid'
import { colors, heights, layout } from './config'
import { type Choice, goalFor, type Row, towerCounts, towers } from './game'
import { element, required } from './required'
import { createTurntables } from './turntables'

function badgePoint(x: number) {
    return point(x, -1.06, 1.38)
}

function labelOpacity(z: number) {
    return 1 - T.MathUtils.smoothstep(Math.abs(z), 0.2, 0.49)
}

interface TowerLabel {
    x: number
    y: number
    text: string
    background?: string
    z: number
}

export type BoardView = Readonly<{
    active: number
    direction?: Move['direction']
    selected?: Choice
    picked?: number
    neighbors?: readonly number[]
    hint?: number
}>

export type Motion = Readonly<{ from: Row; move: Move; t: number }>

const { width, height: canvasHeight, towerSpacing, heightUnit: unit } = layout
const renderer = new T.WebGLRenderer({ canvas: element<HTMLCanvasElement>('#scene'), antialias: true })
renderer.setClearColor(0xe5e8ec)
const scene = new T.Scene()
const camera = new T.OrthographicCamera(-5, 5, 3, -3, 0.1, 60)
camera.position.set(4, layout.cameraTargetY + 10, 20)
camera.lookAt(0, layout.cameraTargetY, 0)
camera.updateMatrixWorld()
const sun = new T.DirectionalLight(0xffffff, 2.2)
sun.position.set(-4, 9, 4)
scene.add(sun, new T.HemisphereLight(0xffffff, 0xb1bfce, 1.8))
const geometry = new T.BoxGeometry()
function box(color: number) {
    const mesh = new T.Mesh(geometry, new T.MeshStandardMaterial({ color }))
    scene.add(mesh)
    return mesh
}
const blocks = Array.from({ length: towerCounts.max + 2 }, () => ({
    x: 0,
    slices: Array.from({ length: layout.maxSlices }, () => box(0xffffff)),
    body: box(0xffffff),
    seams: Array.from({ length: heights.max + 1 }, () => box(0x929ca8)),
}))
// Index by solved position so props follow the same tower through every crossing.
export const roofAnchors = blocks.map(({ x }) => {
    const anchor = new T.Group()
    anchor.position.x = x
    scene.add(anchor)
    return anchor
})
const turntables = createTurntables(scene)
const canvas = element<HTMLCanvasElement>('#input')
const ctx = required(canvas.getContext('2d'), 'Canvas 2D')
let scale = 1

function point(x: number, y: number, z = 0.56) {
    const v = new T.Vector3(x, y, z).project(camera)
    return [((1 + v.x) * width) / 2, ((1 - v.y) * canvasHeight) / 2] as const
}

let goal: Row = []

const lift = 0.24

export function towerPosition(index: number, height: number) {
    camera.updateMatrixWorld()
    const x = blocks[index + 1].x
    const [center, top] = point(x, height * unit + lift, 0)
    const spacing = point(x + towerSpacing, 0, 0)[0] - center
    const bottom = badgePoint(x)[1] + 22
    const start = Math.max(0, top - 67)
    return {
        left: (center - spacing / 2) / width,
        top: start / canvasHeight,
        width: spacing / width,
        height: (bottom - start) / canvasHeight,
    }
}

export function configureBoard(towerCount: number) {
    goal = goalFor(towerCount)
    const zoom = Math.min(0.9, 6.6 / (towerCount + 2))
    camera.zoom = zoom
    camera.updateProjectionMatrix()
    turntables.configure(towerCount)
    blocks.forEach((block, i) => {
        block.x = (i - (towerCount + 1) / 2) * towerSpacing
        block.body.visible = i <= towerCount + 1
        for (const part of [...block.slices, ...block.seams]) {
            part.visible = false
        }
    })
    return { roofs: towers(goal).map((h) => h * unit), first: blocks[0].x, zoom }
}

export function observeBoard(resize: () => void) {
    new ResizeObserver(() => {
        const size = canvas.getBoundingClientRect().width
        if (!size) {
            return
        }
        scale = size / width
        const density = scale * devicePixelRatio
        canvas.width = Math.round(width * density)
        canvas.height = Math.round(canvasHeight * density)
        ctx.setTransform(density, 0, 0, density, 0, 0)
        renderer.setSize(canvas.width, canvas.height, false)
        resize()
    }).observe(canvas)
}

export function clearOverlay() {
    ctx.clearRect(0, 0, width, canvasHeight)
}

export function paint() {
    renderer.render(scene, camera)
}
export { camera, scene }

export function drawBoard(
    row: Row,
    motion: Motion | undefined,
    { active: pair, direction, selected, picked = -1, neighbors, hint = -1 }: BoardView,
) {
    const angle = motion ? motion.move.direction * Math.PI * motion.t : 0
    turntables.turn(motion?.move.index ?? pair, angle, motion?.move.direction ?? direction)
    const display = motion?.from ?? row
    const levels = towers(display)
    clearOverlay()
    ctx.textAlign = 'center'
    const labels: TowerLabel[] = []
    blocks.forEach(({ x, body, seams, slices }, i) => {
        if (!body.visible) {
            return
        }
        const fixed = i === 0 || i === display.length + 1
        const tower = display[i - 1]
        let height = levels[i],
            z = 0
        let rotation = 0
        if (motion) {
            const { move } = motion
            const side = i - 1 - move.index
            if (side === 0 || side === 1) {
                const sign = side === 0 ? 1 : -1
                rotation = angle
                const travel = (1 - Math.cos(angle)) / 2
                z = sign * (towerSpacing / 2) * Math.sin(angle)
                x += sign * towerSpacing * travel
                height = T.MathUtils.lerp(height, row[i - 1 + sign].height, travel)
            }
        }
        turntables.place(i, x, z)
        body.rotation.y = rotation
        const top = height * unit
        const home = fixed ? i : goal.findIndex(({ id }) => id === tower.id) + 1
        const chosen = !!tower && i - 1 === picked
        const neighbor = neighbors?.includes(i - 1)
        const offset = chosen ? lift : 0
        roofAnchors[home].position.set(x, top + offset, z)
        const active = pair >= 0 && (i === pair + 1 || i === pair + 2)
        body.material.color.set(fixed ? 0x657183 : colors[tower.id])
        body.material.emissive.set(chosen ? 0x664013 : active || neighbor ? 0x484848 : 0)
        const value = tower?.crossings ?? 0
        // One signed crossing adds a 60-degree twist in six steps.
        // Limit the mesh density on long words. The badge retains the exact total.
        const count = Math.min(slices.length, layout.slicesPerCrossing * Math.abs(value))
        const cap = count ? 0.09 : top + 0.22
        body.scale.set(1.14, cap, 1.1)
        body.position.set(x, top + offset - cap / 2, z)
        const pitch = (top + 0.22 - cap) / Math.max(1, count)
        slices.forEach((slice, j) => {
            slice.visible = j < count
            if (!slice.visible) {
                return
            }
            slice.material.color.copy(body.material.color)
            slice.material.emissive.copy(body.material.emissive)
            slice.scale.set(0.8, pitch * 0.985, 0.8)
            slice.position.set(x, offset - 0.22 + (j + 0.5) * pitch, z)
            slice.rotation.y = rotation + (Math.sign(value) * (j + 0.5) * Math.PI) / 18
        })
        seams.forEach((line, j) => {
            line.visible = !count && j * unit < top - 0.01
            line.rotation.y = rotation
            line.scale.set(1.144, 0.012, 1.104)
            line.position.set(x, offset + j * unit, z)
        })
        const [px, py] = point(x, top + offset, z - 0.55)
        if (tower) {
            const text = value > 0 ? `+${value}` : String(value)
            const [bx, by] = badgePoint(x)
            ctx.save()
            ctx.globalAlpha = labelOpacity(z)
            ctx.font = `bold ${Math.min(30, 21 / scale)}px system-ui`
            const w = Math.max(44, ctx.measureText(text).width + 18)
            ctx.fillStyle = value === 0 ? '#ffffffbb' : '#243248'
            ctx.beginPath()
            ctx.roundRect(bx - w / 2, by - 19, w, 38, 10)
            ctx.fill()
            ctx.fillStyle = value === 0 ? '#425066' : 'white'
            ctx.textBaseline = 'middle'
            ctx.fillText(text, bx, by, 88)
            ctx.restore()
        }
        if (tower) {
            const background = chosen || i - 1 === hint ? '#ffcc75' : neighbor ? '#334d69' : undefined
            labels.push({ x: px, y: py - 23, text: `${tower.id} ${Math.round(height)}`, z, background })
        }
    })
    paint()
    ctx.textBaseline = 'middle'
    ctx.font = `bold ${Math.min(32, 20 / scale)}px system-ui`
    for (const label of labels.sort((a, b) => a.z - b.z)) {
        ctx.globalAlpha = labelOpacity(label.z)
        if (label.background) {
            const w = ctx.measureText(label.text).width + 16
            ctx.fillStyle = label.background
            ctx.beginPath()
            ctx.roundRect(label.x - w / 2, label.y - 20, w, 40, 12)
            ctx.fill()
        }
        if (!label.background) {
            ctx.lineWidth = 5
            ctx.strokeStyle = '#e5e8ec'
            ctx.strokeText(label.text, label.x, label.y)
        }
        ctx.fillStyle = label.background === '#334d69' ? 'white' : '#283546'
        ctx.fillText(label.text, label.x, label.y)
    }
    ctx.globalAlpha = 1
    if (selected) {
        const {
            move: { index },
            next,
        } = selected
        for (const i of [index, index + 1]) {
            const x = blocks[i + 1].x
            const top = next[i].height * unit
            ctx.save()
            ctx.strokeStyle = '#283546'
            ctx.lineWidth = 2
            ctx.setLineDash([6, 5])
            ctx.beginPath()
            ctx.moveTo(...point(x - 0.56, top))
            ctx.lineTo(...point(x + 0.56, top))
            ctx.stroke()
            ctx.restore()
        }
    }
}
