import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const launcher = fileURLToPath(
  new URL('../bin/local-action.js', import.meta.url)
)

describe('Launcher package manager detection', () => {
  it.each([
    {
      name: 'pnpm from devEngines',
      manifest: {
        devEngines: {
          packageManager: {
            name: 'pnpm',
            version: '^11.5.2',
            onFail: 'download'
          }
        }
      },
      expected: 'pnpm dlx pnpm'
    },
    {
      name: 'pnpm from packageManager',
      manifest: { packageManager: 'pnpm@10.0.0' },
      expected: 'pnpm dlx pnpm'
    },
    {
      name: 'explicit packageManager takes precedence',
      manifest: {
        packageManager: 'npm@11.0.0',
        devEngines: { packageManager: { name: 'pnpm' } }
      },
      expected: 'npm exec npm'
    },
    {
      name: 'npm by default',
      manifest: {},
      expected: 'npm exec npm'
    },
    {
      name: 'Yarn Classic',
      manifest: { packageManager: 'yarn@1.22.0' },
      expected: 'yarn exec yarn'
    },
    {
      name: 'modern Yarn',
      manifest: { packageManager: 'yarn@4.0.0' },
      expected: 'yarn dlx yarn'
    },
    {
      name: 'npm with unrelated devEngines',
      manifest: { devEngines: { packageManager: { name: 'npm' } } },
      expected: 'npm exec npm'
    }
  ])('Selects $name', ({ manifest, expected }) => {
    const directory = mkdtempSync(path.join(tmpdir(), 'local-action-launcher-'))

    try {
      const commands = path.join(directory, 'bin')
      const project = path.join(directory, 'project')

      mkdirSync(commands)
      mkdirSync(project)
      writeFileSync(
        path.join(project, 'package.json'),
        JSON.stringify(manifest)
      )

      // Stub package manager executables to test the real launcher without
      // installing packages or making network requests.
      for (const manager of ['npm', 'pnpm', 'yarn']) {
        if (process.platform === 'win32')
          writeFileSync(
            path.join(commands, `${manager}.cmd`),
            `@echo off\r\necho ${manager} %1 %NODE_PACKAGE_MANAGER%\r\n`
          )
        else
          writeFileSync(
            path.join(commands, manager),
            `#!/bin/sh\nprintf '%s %s %s\\n' '${manager}' "$1" "$NODE_PACKAGE_MANAGER"\n`,
            { mode: 0o755 }
          )
      }

      const env = { ...process.env }
      const pathKey =
        Object.keys(env).find(key => key.toUpperCase() === 'PATH') ?? 'PATH'
      env[pathKey] = [commands, env[pathKey]].join(path.delimiter)

      const output = execFileSync(
        process.execPath,
        [launcher, '.', 'src/main.ts', '.env'],
        { cwd: project, env, encoding: 'utf8' }
      )

      expect(output.trim()).toBe(expected)
    } finally {
      rmSync(directory, { recursive: true, force: true })
    }
  })
})
