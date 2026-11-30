import path from 'node:path'
import { buildCompositeWorkflow } from '../bin/composite-plan.js'

describe('Composite workflow generation', () => {
  const metadata = {
    runs: { using: 'composite' },
    inputs: { greeting: {}, 'user-name': {}, fallback: {} }
  }

  it('generates a workflow for a nested action', () => {
    const workflow = buildCompositeWorkflow(
      path.join('actions', 'example'),
      metadata,
      {}
    )
    expect(workflow).toEqual({
      name: 'Local composite action',
      on: 'workflow_dispatch',
      jobs: {
        'local-action': {
          'runs-on': 'ubuntu-latest',
          steps: [{ uses: './actions/example' }]
        }
      }
    })
  })

  it('references explicit inputs without embedding their values', () => {
    const workflow = buildCompositeWorkflow('', metadata, {
      INPUT_GREETING: 'private value',
      'INPUT_USER-NAME': ''
    })
    expect(workflow.jobs['local-action'].steps[0]).toEqual({
      uses: './',
      with: {
        greeting: "${{ env['INPUT_GREETING'] }}",
        'user-name': "${{ env['INPUT_USER-NAME'] }}"
      }
    })
    expect(JSON.stringify(workflow)).not.toContain('private value')
  })

  it('rejects non-composite actions', () => {
    expect(() =>
      buildCompositeWorkflow('', { runs: { using: 'node24' } }, {})
    ).toThrow('The action must declare runs.using: composite')
  })

  it('rejects action paths outside the workspace', () => {
    expect(() =>
      buildCompositeWorkflow(path.join('..', 'elsewhere'), metadata, {})
    ).toThrow('The composite action must be inside the Git workspace')
  })

  it('rejects invalid input identifiers', () => {
    expect(() =>
      buildCompositeWorkflow(
        '',
        { ...metadata, inputs: { "bad'name": {} } },
        {}
      )
    ).toThrow('Invalid action input name')
  })
})
