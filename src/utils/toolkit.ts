import { existsSync, realpathSync } from 'node:fs'
import path from 'node:path'

/**
 * Find the nearest installed Toolkit package visible from an action entrypoint.
 * Unlike require.resolve(), this also handles import-only package exports.
 *
 * @param entrypoint Absolute path to the action's source file
 * @param name Toolkit package name
 * @returns Real package directory, or undefined when not installed
 */
export function resolveToolkitPackage(
  entrypoint: string,
  name: string
): string | undefined {
  let directory = path.dirname(path.resolve(entrypoint))

  while (true) {
    const candidate = path.join(directory, 'node_modules', name)

    if (existsSync(path.join(candidate, 'package.json')))
      return realpathSync(candidate)

    const parent = path.dirname(directory)
    if (parent === directory) return undefined

    directory = parent
  }
}
