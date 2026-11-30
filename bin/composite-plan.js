import path from 'node:path'

/**
 * Create a minimal workflow that delegates execution to act.
 * Input values are read through the env context rather than embedded in YAML.
 */
export function buildCompositeWorkflow(relativePath, metadata, env) {
  if (metadata?.runs?.using !== 'composite')
    throw new Error('The action must declare runs.using: composite')

  if (
    path.isAbsolute(relativePath) ||
    relativePath === '..' ||
    relativePath.startsWith('..' + path.sep)
  )
    throw new Error('The composite action must be inside the Git workspace')

  const uses = './' + relativePath.split(path.sep).join('/')
  const step = { uses }
  const inputs = {}

  for (const name of Object.keys(metadata.inputs ?? {})) {
    if (!/^[A-Za-z_][A-Za-z0-9_-]*$/.test(name))
      throw new Error(`Invalid action input name: ${name}`)

    const key = 'INPUT_' + name.toUpperCase()
    if (Object.hasOwn(env, key))
      inputs[name] = '${{ env[\'' + key + '\'] }}'
  }

  if (Object.keys(inputs).length > 0) step.with = inputs

  return {
    name: 'Local composite action',
    on: 'workflow_dispatch',
    jobs: {
      'local-action': {
        'runs-on': 'ubuntu-latest',
        steps: [step]
      }
    }
  }
}
