export {}

declare global {
  interface Window {
    __ModuleLoader__: {
      load: (mod: { id: string; factory: (require: (id: string) => unknown) => PanoModule }) => void
    }
  }
}
