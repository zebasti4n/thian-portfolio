function normalizeComponentLabel(value: string | null | undefined) {
    return String(value || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toUpperCase()
        .replace(/\s+/g, ' ')
        .trim()
}

const INTERNAL_ONLY_COMPONENT_PATTERNS = [
    'COMITE INTERNO',
]

export function isInternalOnlyComponentName(name: string | null | undefined) {
    const normalized = normalizeComponentLabel(name)
    if (!normalized) return false

    return INTERNAL_ONLY_COMPONENT_PATTERNS.some((pattern) => normalized.includes(pattern))
}

export function filterClientVisibleComponents<T extends { name?: string | null }>(components: T[]) {
    return components.filter((component) => !isInternalOnlyComponentName(component?.name))
}
