import * as T from 'three'
import { layout } from './config'
import { towerCounts } from './game'
import { required } from './required'

const radius = layout.towerSpacing / 2 + 0.84
const teeth = 40

// Half-turn symmetry lets the next move start at zero without a visible reset.
function dialTexture(active: boolean, arrow: boolean) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 768
    const ctx = required(canvas.getContext('2d'), 'Turntable dial')
    ctx.translate(384, 384)
    const accent = active ? '#ffb44f' : '#d2ddea'
    function circle(r: number, color: string, width: number) {
        ctx.strokeStyle = color
        ctx.lineWidth = width
        ctx.beginPath()
        ctx.arc(0, 0, r, 0, 2 * Math.PI)
        ctx.stroke()
    }
    circle(339, '#27394f', 88)
    circle(339, active ? '#995020' : '#596f88', 70)
    circle(374, accent, 8)
    circle(304, accent, 8)
    for (let i = 0; i < teeth; i++) {
        ctx.rotate((Math.PI * 2) / teeth)
        ctx.fillStyle = accent
        ctx.fillRect(-5, 339, 10, 24)
        if (i % 10 === 0 && !arrow) {
            ctx.fillStyle = active ? '#ffdf84' : '#a9bbce'
            ctx.beginPath()
            ctx.arc(0, 0, 321, Math.PI / 2 + 0.1, Math.PI / 2 + 0.63)
            ctx.strokeStyle = ctx.fillStyle
            ctx.lineWidth = 10
            ctx.stroke()
        }
        if (i % 5 === 0) {
            ctx.fillStyle = '#314057'
            ctx.beginPath()
            ctx.arc(0, 342, 18, 0, 2 * Math.PI)
            ctx.fill()
            ctx.fillStyle = active ? '#ffe298' : '#f3c170'
            ctx.beginPath()
            ctx.arc(0, 342, 11, 0, 2 * Math.PI)
            ctx.fill()
        }
    }
    if (arrow) {
        for (let i = 0; i < 2; i++) {
            ctx.rotate(Math.PI)
            ctx.beginPath()
            ctx.arc(0, 0, 339, 1.21, 1.93)
            ctx.strokeStyle = '#995020'
            ctx.lineWidth = 54
            ctx.stroke()
            ctx.beginPath()
            ctx.arc(0, 0, 339, 1.34, 1.91)
            ctx.strokeStyle = '#fff0ae'
            ctx.lineWidth = 16
            ctx.stroke()
            ctx.rotate(-0.22)
            ctx.beginPath()
            ctx.moveTo(0, 310)
            ctx.lineTo(46, 337)
            ctx.lineTo(0, 368)
            ctx.fillStyle = '#fff0ae'
            ctx.fill()
            ctx.rotate(0.22)
        }
    }
    const texture = new T.CanvasTexture(canvas)
    texture.colorSpace = T.SRGBColorSpace
    texture.anisotropy = 4
    return texture
}

function gearGeometry() {
    const outline = new T.Shape()
    for (let i = 0; i < teeth; i++) {
        for (const [phase, reach] of [
            [0, 0],
            [0.12, 0.07],
            [0.62, 0.07],
            [0.74, 0],
        ]) {
            const angle = ((i + phase) * Math.PI * 2) / teeth
            const r = radius + reach
            const x = r * Math.cos(angle)
            const y = r * Math.sin(angle)
            if (!i && !phase) {
                outline.moveTo(x, y)
                continue
            }
            outline.lineTo(x, y)
        }
    }
    outline.closePath()
    return new T.ExtrudeGeometry(outline, { depth: 0.13, bevelEnabled: false }).rotateX(-Math.PI / 2)
}

export function createTurntables(scene: T.Scene) {
    const steel = new T.MeshStandardMaterial({ color: 0x58697e })
    const deck = new T.MeshStandardMaterial({ color: 0xa2b0c1 })
    const rail = new T.Mesh(new T.BoxGeometry(1, 0.14, 1.52), steel)
    rail.position.y = -0.58
    scene.add(rail)
    const gear = gearGeometry()
    const plate = new T.CylinderGeometry(radius, radius, 0.07, 96)
    const face = new T.PlaneGeometry(2 * radius, 2 * radius).rotateX(-Math.PI / 2)
    const dial = (active: boolean, arrow = false) =>
        new T.MeshBasicMaterial({ map: dialTexture(active, arrow), alphaTest: 0.5 })
    const normal = dial(false)
    const selected = dial(true)
    const directed = dial(true, true)
    const rotors = Array.from({ length: towerCounts.max - 1 }, (_, index) => {
        const rotor = new T.Group()
        const wheel = new T.Mesh(gear, steel)
        wheel.position.y = -0.53
        const disk = new T.Mesh(plate, deck)
        disk.position.y = -0.365
        const ring = new T.Mesh(face, normal)
        // Neighbouring tracks cross at a shared tower. Separate their markings in depth.
        ring.position.y = -0.325 + (index % 3) * 0.004
        rotor.add(wheel, disk, ring)
        scene.add(rotor)
        return { rotor, ring }
    })
    const shoe = new T.CylinderGeometry(0.59, 0.62, 0.09, 64)
    const plinth = new T.BoxGeometry(1.22, 0.29, 1.3)
    const seats = Array.from({ length: towerCounts.max + 2 }, () => {
        const seat = new T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>(shoe, steel)
        scene.add(seat)
        return seat
    })
    function configure(count: number) {
        rail.scale.x = (count + 2) * layout.towerSpacing + 0.14
        seats.forEach((seat, i) => {
            seat.visible = i < count + 2
            const fixed = i === 0 || i === count + 1
            seat.geometry = fixed ? plinth : shoe
            seat.position.y = fixed ? -0.365 : -0.265
            seat.material = fixed ? deck : steel
        })
        rotors.forEach(({ rotor }, i) => {
            rotor.visible = i < count - 1
            rotor.position.x = (i + 1 - count / 2) * layout.towerSpacing
        })
    }
    function turn(active: number, angle: number, direction?: number) {
        rotors.forEach(({ rotor, ring }, i) => {
            rotor.rotation.y = i === active ? angle : 0
            rotor.position.y = i === active ? 0.012 : 0
            ring.material = i === active ? (direction ? directed : selected) : normal
            ring.scale.x = direction === -1 && i === active ? -1 : 1
        })
    }
    function place(index: number, x: number, z: number) {
        const seat = seats[index]
        seat.position.x = x
        seat.position.z = z
    }
    return { configure, turn, place }
}
