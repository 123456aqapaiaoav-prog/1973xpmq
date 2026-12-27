import { describe, expect, it } from 'vitest'
import { runScenarios } from '../../../scripts/test-scenarios.mjs'
import {
  acceptNegotiatedCapabilities,
  browserAuthorizationExchangeRequestSchema,
  browserAuthorizationExchangeResponseSchema,
  deviceRefreshRequestSchema,
  deviceRegistrationRequestSchema,
  deviceTokenPairSchema,
  decodeControlFrame,
  decodeMessage,
  decodeRelayDataFrame,
  encodeControlFrame,
  createTransferSchemas,
  deviceIdSchema,
  harnessRemoteCallParamsSchema,
  harnessRemoteStreamCloseParamsSchema,
  harnessRemoteStreamOpenParamsSchema,
  hostRegistrationCodeRequestSchema,
  parseControlFrame,
  rpcErrorPayloadSchema,
  rpcRequestPayloadSchema,
  attachRequestSchema,
  attachResponseSchema,
  listRequestSchema,
  openRequestSchema,
  chunkRequestSchema,
  closeRequestSchema,
  modelShareListResponseSchema,
  modelShareOpenResponseSchema,
  modelShareChunkResponseSchema,
  modelShareCloseResponseSchema,
  selectCapabilities,
  selectProtocolVersion,
} from '../src/index.js'
import { loadProtocolFixtures, type ProtocolFixtureCase } from './conformance-fixture-loader.js'

const suites = await loadProtocolFixtures()

for (const suite of suites) {
  describe(`${suite.name} conformance fixtures`, () => {
    const contracts = new Map<string, ProtocolFixtureCase[]>()
    for (const testCase of suite.cases) {
      const input = fixtureInput(testCase)
      const contract = testCase.operation === 'parseControlFrame'
        ? `${testCase.operation}:${input.type ?? 'envelope'}`
        : testCase.operation
      const cases = contracts.get(contract) ?? []
      cases.push(testCase)
      contracts.set(contract, cases)
    }
    for (const [contract, cases] of contracts) {
      it(contract, async () => {
        await runScenarios(
          cases.map((testCase) => ({
            name: testCase.name,
            run: () => {
              const execute = () => executeFixture(testCase)
              if (!testCase.expect.accepted) {
                expect(execute).toThrow()
                return
              }
              const result = execute()
              if ('selected' in testCase.expect) expect(result ?? null).toEqual(testCase.expect.selected)
              if ('value' in testCase.expect) expect(result).toEqual(testCase.expect.value)
            },
          })),
        )
      })
    }
  })
}

describe('conformance fixture device IDs', () => {
  it('uses UUID or ULID for every accepted device identifier', () => {
    for (const suite of suites) {
      for (const testCase of suite.cases) {
        if (!testCase.expect.accepted) continue
        for (const [key, value] of deviceIdentifiers(testCase.input)) {
          expect(deviceIdSchema.safeParse(value).success, `${testCase.name}: ${key}=${value}`).toBe(true)
        }
      }
    }
  })
})

function executeFixture(testCase: ProtocolFixtureCase): unknown {
  const input = fixtureInput(testCase)
  if (testCase.operation === 'parseControlFrame') return parseControlFrame(testCase.input)
  if (testCase.operation === 'parseDeviceRegistrationRequest') return deviceRegistrationRequestSchema.parse(testCase.input)
  if (testCase.operation === 'parseHostRegistrationCodeRequest') return hostRegistrationCodeRequestSchema.parse(testCase.input)
  if (testCase.operation === 'parseDeviceRefreshRequest') return deviceRefreshRequestSchema.parse(testCase.input)
  if (testCase.operation === 'parseDeviceTokenPair') return deviceTokenPairSchema.parse(testCase.input)
  if (testCase.operation === 'parseBrowserAuthorizationExchangeRequest') {
    return browserAuthorizationExchangeRequestSchema.parse(testCase.input)
  }
  if (testCase.operation === 'parseBrowserAuthorizationExchangeResponse') {
    return browserAuthorizationExchangeResponseSchema.parse(testCase.input)
  }
  if (testCase.operation === 'parseRpcRequestPayload') return rpcRequestPayloadSchema.parse(testCase.input)
  if (testCase.operation === 'parseHarnessRemoteCall') return harnessRemoteCallParamsSchema.parse(testCase.input)
  if (testCase.operation === 'parseHarnessRemoteStreamOpen') return harnessRemoteStreamOpenParamsSchema.parse(testCase.input)
  if (testCase.operation === 'parseHarnessRemoteStreamClose') return harnessRemoteStreamCloseParamsSchema.parse(testCase.input)
  if (testCase.operation === 'decodeBinaryWorkspaceFrame') {
    const prefix = Buffer.from(requiredString(input.prefixHex, 'prefixHex'), 'hex')
    const header = Buffer.from(requiredString(input.headerJson, 'headerJson'), 'utf8')
    const body = Buffer.from(requiredString(input.bodyHex, 'bodyHex'), 'hex')
    const length = Buffer.alloc(4)
    length.writeUInt32BE(header.length)
    return decodeMessage(Buffer.concat([prefix, length, header, body]))
  }
  if (testCase.operation === 'parseRpcErrorPayload') return rpcErrorPayloadSchema.parse(testCase.input)
  if (testCase.operation === 'parseModelShareRequest') {
    const method = requiredString(input.method, 'method')
    const schemas = { list: listRequestSchema, open: openRequestSchema, chunk: chunkRequestSchema, close: closeRequestSchema, attach: attachRequestSchema }
    const schema = schemas[method as keyof typeof schemas]
    if (schema === undefined) throw new Error('Unknown model share method')
    return schema.parse(input.params)
  }
  if (testCase.operation === 'parseModelShareResponse') {
    const method = requiredString(input.method, 'method')
    const schemas = { list: modelShareListResponseSchema, open: modelShareOpenResponseSchema, chunk: modelShareChunkResponseSchema, close: modelShareCloseResponseSchema, attach: attachResponseSchema }
    const schema = schemas[method as keyof typeof schemas]
    if (schema === undefined) throw new Error('Unknown model share method')
    return schema.parse(input.result)
  }
  if (testCase.operation === 'encodeControlFrameWithLimits') {
    const input = fixtureInput(testCase)
    return encodeControlFrame(parseControlFrame(input.frame), controlFrameLimits(input))
  }
  if (testCase.operation === 'decodeControlFrameWithLimits') {
    const input = fixtureInput(testCase)
    return decodeControlFrame(requiredString(input.data, 'data'), controlFrameLimits(input))
  }
  if (testCase.operation === 'decodeRelayDataFrameWithLimits') {
    return decodeRelayDataFrame(requiredString(input.data, 'data'), controlFrameLimits(input))
  }
  if (testCase.operation === 'parseTransferOpen' || testCase.operation === 'parseTransferChunk'
    || testCase.operation === 'parseTransferId' || testCase.operation === 'parseTransferRead') {
    const schemas = createTransferSchemas(
      requiredNumber(input.maxBytes, 'maxBytes'),
      optionalNumber(input.maxChunkBase64Length, 'maxChunkBase64Length'),
    )
    if (testCase.operation === 'parseTransferOpen') return schemas.open.parse(input.params)
    if (testCase.operation === 'parseTransferChunk') return schemas.chunk.parse(input.params)
    if (testCase.operation === 'parseTransferId') return schemas.id.parse(input.params)
    return schemas.read.parse(input.params)
  }
  if (testCase.operation === 'selectProtocolVersion') {
    return selectProtocolVersion(numberList(input.offered, 'offered'), numberList(input.supported, 'supported'))
  }
  if (testCase.operation === 'selectCapabilities') {
    return selectCapabilities(stringList(input.offered, 'offered'), stringList(input.supported, 'supported'))
  }
  const negotiated = 'negotiated' in input ? stringList(input.negotiated, 'negotiated') : undefined
  return acceptNegotiatedCapabilities(stringList(input.offered, 'offered'), negotiated)
}

function controlFrameLimits(input: Record<string, unknown>) {
  const rawLimits = record(input.limits, 'limits')
  const maxControlFrameBytes = optionalNumber(rawLimits.maxControlFrameBytes, 'maxControlFrameBytes')
  const maxRelayFrameBytes = optionalNumber(rawLimits.maxRelayFrameBytes, 'maxRelayFrameBytes')
  return { maxControlFrameBytes, maxRelayFrameBytes }
}

function fixtureInput(testCase: ProtocolFixtureCase): Record<string, unknown> {
  if (typeof testCase.input !== 'object' || testCase.input === null || Array.isArray(testCase.input)) {
    throw new Error(`Fixture input must be an object: ${testCase.name}`)
  }
  return testCase.input as Record<string, unknown>
}

function numberList(value: unknown, name: string): number[] {
  if (!Array.isArray(value) || !value.every(item => typeof item === 'number')) {
    throw new Error(`Fixture ${name} must be a number array.`)
  }
  return value
}

function stringList(value: unknown, name: string): string[] {
  if (!Array.isArray(value) || !value.every(item => typeof item === 'string')) {
    throw new Error(`Fixture ${name} must be a string array.`)
  }
  return value
}

function record(value: unknown, name: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`Fixture ${name} must be an object.`)
  }
  return value as Record<string, unknown>
}

const DEVICE_IDENTIFIER_KEYS = new Set([
  'deviceId',
  'hostDeviceId',
  'clientDeviceId',
  'targetDeviceId',
  'peerDeviceId',
])

function deviceIdentifiers(value: unknown, path = ''): Array<[string, string]> {
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => deviceIdentifiers(item, `${path}[${index}]`))
  }
  if (typeof value !== 'object' || value === null) return []
  return Object.entries(value as Record<string, unknown>).flatMap(([key, item]) => {
    const childPath = path.length === 0 ? key : `${path}.${key}`
    if (DEVICE_IDENTIFIER_KEYS.has(key) && typeof item === 'string') return [[childPath, item]]
    return deviceIdentifiers(item, childPath)
  })
}

function requiredNumber(value: unknown, name: string): number {
  if (typeof value === 'number') return value
  throw new Error(`Fixture ${name} must be a number.`)
}

function optionalNumber(value: unknown, name: string): number | undefined {
  if (value === undefined || typeof value === 'number') return value
  throw new Error(`Fixture ${name} must be a number.`)
}

function requiredString(value: unknown, name: string): string {
  if (typeof value === 'string') return value
  throw new Error(`Fixture ${name} must be a string.`)
}
