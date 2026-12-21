export function required<T>(value: T | null | undefined, name: string): T {
    if (value == null) {
        throw new Error(`Не найден обязательный элемент: ${name}`)
    }
    return value
}

export function element<T extends Element = HTMLElement>(selector: string): T {
    return required(document.querySelector<T>(selector), selector)
}
