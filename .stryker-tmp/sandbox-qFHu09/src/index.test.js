// @ts-nocheck
import process from 'node:process'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  startServer: vi.fn(),
  logError: vi.fn()
}))

vi.mock('#/server/common/helpers/start-server.js', () => ({
  startServer: mocks.startServer
}))
vi.mock('#/server/common/helpers/logging/trace-log.js', () => ({
  logError: mocks.logError
}))

describe('#index', () => {
  let onSpy
  let originalExitCode

  beforeEach(() => {
    vi.resetModules()
    vi.clearAllMocks()
    originalExitCode = process.exitCode
    onSpy = vi.spyOn(process, 'on').mockImplementation(() => process)
  })

  afterEach(() => {
    onSpy.mockRestore()
    process.exitCode = originalExitCode
  })

  test('Should register unhandledRejection before starting the server', async () => {
    const order = []
    onSpy.mockImplementation((event) => {
      order.push(`on:${event}`)
      return process
    })
    mocks.startServer.mockImplementation(async () => {
      order.push('startServer')
    })

    await import('./index.js')

    expect(order).toEqual(['on:unhandledRejection', 'startServer'])
  })

  test('Should log an unhandled rejection and set a failing exit code', async () => {
    mocks.startServer.mockResolvedValue(undefined)
    await import('./index.js')
    const [, handler] = onSpy.mock.calls.find(
      ([event]) => event === 'unhandledRejection'
    )
    const error = new Error('boom')

    handler(error)

    expect(mocks.logError).toHaveBeenCalledExactlyOnceWith({
      journey: 'SERVICE-LIFECYCLE',
      entity: 'PROCESS',
      fn: 'unhandledRejection',
      message: 'FAILURE',
      error
    })
    expect(process.exitCode).toBe(1)
  })
})
