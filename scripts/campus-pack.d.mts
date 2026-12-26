import type { Plugin } from 'vite'
export function campusPack(options?: { inline?: boolean }): Plugin
export function readCampus(): Promise<typeof import('../src/data/campus') & typeof import('../src/data/planting')>
export function packCampus(campus: Awaited<ReturnType<typeof readCampus>>): Uint8Array
export function placeCode(id: string): string
