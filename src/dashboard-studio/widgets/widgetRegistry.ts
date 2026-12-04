import type { Component } from 'vue'

export interface WidgetDefaultLayout {
  w: number
  h: number
  minW?: number
  minH?: number
}

export interface WidgetDefinition {
  type: string
  version: number
  title: string
  loader: () => Promise<Component>
  defaultLayout: WidgetDefaultLayout
}

function cloneDefinition(definition: WidgetDefinition): WidgetDefinition {
  return {
    ...definition,
    defaultLayout: { ...definition.defaultLayout },
  }
}

function isPositiveInteger(value: number | undefined): boolean {
  return typeof value === 'number' && Number.isInteger(value) && value > 0
}

function assertValidDefinition(definition: WidgetDefinition): void {
  if (definition.type.trim() === '') {
    throw new Error('Widget type must be a non-empty string.')
  }
  if (definition.title.trim() === '') {
    throw new Error('Widget title must be a non-empty string.')
  }
  if (!isPositiveInteger(definition.version)) {
    throw new Error('Widget version must be a positive integer.')
  }
  if (typeof definition.loader !== 'function') {
    throw new Error('Widget loader must be a function.')
  }
  if (
    !isPositiveInteger(definition.defaultLayout?.w) ||
    !isPositiveInteger(definition.defaultLayout?.h)
  ) {
    throw new Error('Widget default layout must have positive integer width and height.')
  }
  if (
    definition.defaultLayout.minW !== undefined &&
    !isPositiveInteger(definition.defaultLayout.minW)
  ) {
    throw new Error('Widget default layout minW must be a positive integer.')
  }
  if (
    definition.defaultLayout.minH !== undefined &&
    !isPositiveInteger(definition.defaultLayout.minH)
  ) {
    throw new Error('Widget default layout minH must be a positive integer.')
  }
}

export class WidgetRegistry {
  private readonly definitions = new Map<string, WidgetDefinition>()

  register(definition: WidgetDefinition, options: { replace?: boolean } = {}): void {
    assertValidDefinition(definition)
    if (this.definitions.has(definition.type) && options.replace !== true) {
      throw new Error(`Widget type "${definition.type}" is already registered.`)
    }
    this.definitions.set(definition.type, cloneDefinition(definition))
  }

  unregister(type: string): boolean {
    return this.definitions.delete(type)
  }

  get(type: string): WidgetDefinition | undefined {
    return this.definitions.get(type)
  }

  list(): readonly WidgetDefinition[] {
    return Array.from(this.definitions.values())
  }
}

export const studioWidgetRegistry = new WidgetRegistry()
