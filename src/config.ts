export const heights = { min: 0, max: 8 } as const
export const maxWordLength = 1000

export const colors: Readonly<Record<string, number>> = {
    A: 0xf1ae86,
    B: 0x87c2ee,
    C: 0xb7a2eb,
    D: 0x8bd2b0,
    E: 0xf0cf74,
    F: 0xf597b3,
    G: 0x73d3d8,
    H: 0xbad57b,
}

export const layout = {
    width: 1000,
    height: 600,
    towerSpacing: 1.19,
    heightUnit: 0.5,
    maxSlices: 36,
    slicesPerCrossing: 6,
} as const

export const gesturePx = {
    dragThreshold: 10,
    minTravel: 15,
    maxTravel: 145,
    maxVerticalDrift: 45,
} as const

// Clip timings use seconds. The move tween uses requestAnimationFrame timestamps.
export const timing = {
    moveMs: 850,
    idleFps: 30,
    maxFrameSeconds: 0.08,
    sleepFade: 1.35,
    sleepDuration: 4,
    sleepSpin: 1.6,
    crossFade: 0.085,
    walk: 0.36,
    jump: 0.86,
    walkClip: 0.8,
    jumpClip: 4 / 3,
    liftOff: 0.32,
    flight: 0.56,
    attackFlight: 0.94,
    attackLanding: 0.28,
    reachStart: 0.2,
    strike: 0.48,
    yarnStrike: 0.92,
    yarnFall: 1.2,
    retract: 0.54,
    reachEnd: 0.8,
    potSlide: 0.14,
    potFall: 1,
    cameraFollow: 1.3,
    sitLoop: 2,
    idleCycle: 6,
    blinkCycle: 4.3,
    blinkClip: 2,
    glance: [0, 0.7, 1.6, 2.35],
    turn: [2.5, 3.1, 4.8, 5.8],
    tilt: [3.1, 3.6, 4.2, 4.85],
    wave: [3, 3.42, 4.35, 4.85],
} as const
