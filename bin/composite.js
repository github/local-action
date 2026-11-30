import { execFileSync, spawnSync } from 'node:child_process'
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { parse as parseEnv } from 'dotenv'
import { parse as parseYaml } from 'yaml'
import { buildCompositeWorkflow } from './composite-plan.js'

/**
 * Run an experimental composite action using an installed act executable.
 */
export function runComposite(args) {
  if (args.length === 1 && ['--help', '-h'].includes(args[0])) {
    console.log('Usage: local-action composite <action path> <dotenv file>')
    return 0
  }

  if (args.length !== 2)
    throw new Error('Usage: local-action composite <action path> <dotenv file>')

  const actionPath = realpathSync(path.resolve(args[0]))
  const envPath = path.resolve(args[1])
  const actionFile = ['action.yml', 'action.yaml']
    .map(name => path.join(actionPath, name))
    .find(file => existsSync(file))

  if (!actionFile)
    throw new Error('Path must contain an action.yml / action.yaml file')

  const root = realpathSync(
    execFileSync('git', ['rev-parse', '--show-toplevel'], {
      cwd: actionPath,
      encoding: 'utf8'
    }).trim()
  )
  const metadata = parseYaml(readFileSync(actionFile, 'utf8'))
  const env = parseEnv(readFileSync(envPath, 'utf8'))
  const workflow = buildCompositeWorkflow(
    path.relative(root, actionPath),
    metadata,
    env
  )

  const directory = mkdtempSync(path.join(tmpdir(), 'local-action-composite-'))

  try {
    const workflowFile = path.join(directory, 'workflow.yml')
    const emptyFile = path.join(directory, 'empty')
    writeFileSync(workflowFile, JSON.stringify(workflow, null, 2), {
      mode: 0o600
    })
    writeFileSync(emptyFile, '', { mode: 0o600 })

    const result = spawnSync(
      'act',
      [
        'workflow_dispatch',
        '--directory',
        root,
        '--workflows',
        workflowFile,
        '--env-file',
        envPath,
        '--secret-file',
        emptyFile,
        '--var-file',
        emptyFile,
        '--input-file',
        emptyFile
      ],
      { cwd: root, stdio: 'inherit' }
    )

    if (result.error?.code === 'ENOENT')
      throw new Error('Composite actions require act to be installed on PATH')

    if (result.error) throw result.error

    return result.status ?? 1
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
}
