// @ts-nocheck
import { vi } from 'vitest'

import hapi from '@hapi/hapi'
import { statusCodes } from '../constants/status-codes.js'

const serverSetupTimeoutMs = 30_000

const mockLogger = vi.hoisted(() => ({
  info: vi.fn(),
  warn: vi.fn(),
  debug: vi.fn(),
  error: vi.fn(),
  child: vi.fn(() => mockLogger)
}))

vi.mock('./logging/logger.js', () => ({ createLogger: () => mockLogger }))

describe('#startServer', () => {
  let createServerSpy
  let hapiServerSpy
  let startServerImport
  let createServerImport
  let originalCreateServer

  beforeAll(async () => {
    vi.stubEnv('PORT', '3097')

    createServerImport = await import('../../server.js')
    startServerImport = await import('./start-server.js')

    originalCreateServer = createServerImport.createServer
    createServerSpy = vi.spyOn(createServerImport, 'createServer')
    hapiServerSpy = vi.spyOn(hapi, 'server')
  }, serverSetupTimeoutMs)

  afterAll(() => {
    vi.unstubAllEnvs()
  })

  describe('When server starts', () => {
    let server

    afterAll(async () => {
      await server.stop({ timeout: 0 })
    })

    test('Should start up server as expected', async () => {
      let infoSpy
      createServerSpy.mockImplementationOnce(async () => {
        const created = await originalCreateServer()
        vi.spyOn(created.logger, 'isLevelEnabled').mockReturnValue(true)
        infoSpy = vi.spyOn(created.logger, 'info').mockImplementation(() => {})
        return created
      })
      server = await startServerImport.startServer()

      expect(infoSpy).toHaveBeenCalledWith(
        '[SERVICE-LIFECYCLE][SERVER][startServer][SUCCESS][{"port":3097}]'
      )

      expect(createServerSpy).toHaveBeenCalled()
      expect(hapiServerSpy).toHaveBeenCalled()

      const { result, statusCode } = await server.inject({
        method: 'GET',
        url: '/health'
      })

      expect(result).toEqual({ message: 'success' })
      expect(statusCode).toBe(statusCodes.ok)
    })
  })

  describe('When server start fails', () => {
    test('Should log failed startup message', async () => {
      createServerSpy.mockRejectedValue(new Error('Server failed to start'))

      await expect(startServerImport.startServer()).rejects.toThrow(
        'Server failed to start'
      )

      expect(mockLogger.error).toHaveBeenCalledTimes(1)
      const [fields, message] = mockLogger.error.mock.calls[0]
      expect(fields.err.message).toBe('Server failed to start')
      expect(message).toBe(
        '[SERVICE-LIFECYCLE][SERVER][startServer][FAILURE][Error][Server failed to start]'
      )
    })
  })
})
