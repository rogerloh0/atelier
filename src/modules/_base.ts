export interface ModuleMeta {
  id: string
  label: string
  icon: string
  defaultEnabled: boolean
  defaultPosition: number
}

export interface DashboardModule {
  meta: ModuleMeta
  render(container: HTMLElement): void
  refresh?(): void | Promise<void>
  destroy(): void
  renderSettings?(container: HTMLElement): void
}
