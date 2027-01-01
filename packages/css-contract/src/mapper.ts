import { createMessageConnection, StreamMessageReader, StreamMessageWriter } from 'vscode-jsonrpc/node'
import { type Contract, loadConfig } from './config.ts'
import type { OpenProjectParams, OpenProjectResult, TransformParams } from './protocol.ts'
import { transform } from './transform.ts'

const projects = new Map<string, Contract | undefined>()
const connection = createMessageConnection(
  new StreamMessageReader(process.stdin),
  new StreamMessageWriter(process.stdout)
)

connection.onRequest('initialize', () => ({
  positionEncoding: 'utf-16',
  diagnosticSource: 'css-contract'
}))

connection.onRequest('openProject', async (params: OpenProjectParams): Promise<OpenProjectResult> => {
  const { contract, errors, identity, watchedFiles } = await loadConfig(
    params.configFileName,
    params.options?.config
  )
  projects.set(params.projectHandle, contract)
  return {
    configIdentity: identity,
    watchedFiles,
    ...(errors.length > 0 && {
      optionDiagnostics: errors.map((messageText) => ({ path: [], messageText, code: 2000 }))
    })
  }
})

connection.onRequest('transform', ({ content, projectHandle }: TransformParams) =>
  transform(content, projects.get(projectHandle))
)

connection.onRequest('closeProject', ({ projectHandle }: { projectHandle: string }) => {
  projects.delete(projectHandle)
  return null
})

connection.onClose(() => process.exit(0))
connection.listen()
