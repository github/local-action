import {
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { resolveToolkitPackage } from '../../src/utils/toolkit.js'
import { CORE_STUBS } from '../../src/stubs/core/core.js'

describe('Toolkit package resolution', () => {
  let root: string
  let entrypoint: string

  function install(directory: string, name: string): string {
    const target = path.join(directory, 'node_modules', name)
    mkdirSync(target, { recursive: true })
    writeFileSync(
      path.join(target, 'package.json'),
      JSON.stringify({
        type: 'module',
        exports: { '.': { import: './lib/core.js' } }
      })
    )
    return realpathSync(target)
  }

  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), 'local-action-toolkit-'))
    entrypoint = path.join(root, 'packages', 'action', 'src', 'main.ts')
    mkdirSync(path.dirname(entrypoint), { recursive: true })
  })

  afterEach(() => {
    rmSync(root, { recursive: true, force: true })
  })

  it('finds a hoisted import-only package from a nested action', () => {
    const target = install(root, '@actions/core')
    expect(resolveToolkitPackage(entrypoint, '@actions/core')).toBe(target)
  })

  it('prefers the package nearest to the entrypoint', () => {
    install(root, '@actions/core')
    const target = install(path.join(root, 'packages', 'action'), '@actions/core')
    expect(resolveToolkitPackage(entrypoint, '@actions/core')).toBe(target)
  })

  it('finds a hoisted artifact package even when not a direct dependency', () => {
    const target = install(root, '@actions/artifact')
    expect(resolveToolkitPackage(entrypoint, '@actions/artifact')).toBe(target)
  })

  it('returns the real directory of a symlinked package', () => {
    const target = install(path.join(root, 'store'), '@actions/core')
    const link = path.join(root, 'node_modules', '@actions', 'core')
    mkdirSync(path.dirname(link), { recursive: true })
    symlinkSync(target, link, 'junction')
    expect(resolveToolkitPackage(entrypoint, '@actions/core')).toBe(target)
  })

  it('returns undefined for an absent package', () => {
    expect(resolveToolkitPackage(entrypoint, '@local-action-test/missing')).toBe(
      undefined
    )
  })
})

describe('Core 3.0 compatibility exports', () => {
  it('exposes the ExitCode enum', () => {
    expect(CORE_STUBS.ExitCode.Success).toBe(0)
    expect(CORE_STUBS.ExitCode.Failure).toBe(1)
    expect(CORE_STUBS.ExitCode[0]).toBe('Success')
  })

  it('shares the same summary instance between both export names', () => {
    expect(CORE_STUBS.markdownSummary).toBe(CORE_STUBS.summary)
  })
})
