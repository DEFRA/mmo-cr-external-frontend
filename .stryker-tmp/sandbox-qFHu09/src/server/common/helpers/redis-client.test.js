// @ts-nocheck
import { vi } from 'vitest'

import { Cluster, Redis } from 'ioredis'

import { config } from '#/config/config.js'
import { buildRedisClient } from './redis-client.js'

const mockLogger = vi.hoisted(() => ({ info: vi.fn(), error: vi.fn() }))
const mockHandlers = vi.hoisted(() => ({}))

vi.mock('./logging/logger.js', () => ({ createLogger: () => mockLogger }))
vi.mock('ioredis', () => ({
  ...vi.importActual('ioredis'),
  Cluster: vi.fn(function () {
    return { on: (event, handler) => (mockHandlers[event] = handler) }
  }),
  Redis: vi.fn(function () {
    return { on: (event, handler) => (mockHandlers[event] = handler) }
  })
}))

describe('#buildRedisClient', () => {
  describe('When Redis Single InstanceCache is requested', () => {
    beforeEach(() => {
      buildRedisClient(config.get('redis'))
    })

    test('Should instantiate a single Redis client', () => {
      expect(Redis).toHaveBeenCalledWith({
        db: 0,
        host: '127.0.0.1',
        keyPrefix: 'mmo-cr-external-frontend:',
        port: 6379
      })
    })
  })

  describe('When a Redis Cluster is requested', () => {
    beforeEach(() => {
      buildRedisClient({
        ...config.get('redis'),
        useSingleInstanceCache: false,
        useTLS: true,
        username: 'user',
        password: 'pass'
      })
    })

    test('Should instantiate a Redis Cluster client', () => {
      expect(Cluster).toHaveBeenCalledWith(
        [{ host: '127.0.0.1', port: 6379 }],
        {
          dnsLookup: expect.any(Function),
          keyPrefix: 'mmo-cr-external-frontend:',
          redisOptions: { db: 0, password: 'pass', tls: {}, username: 'user' },
          slotsRefreshTimeout: 10000
        }
      )
    })
  })

  describe('When Redis reports connection events', () => {
    beforeEach(() => {
      buildRedisClient(config.get('redis'))
    })

    test('Should log a connection in the structured format', () => {
      mockHandlers.connect()

      expect(mockLogger.info).toHaveBeenCalledWith(
        '[SERVICE-LIFECYCLE][REDIS][buildRedisClient][CONNECTED]'
      )
    })

    test('Should log the connection error with its code and message', () => {
      mockHandlers.error(
        Object.assign(new Error('connect ECONNREFUSED 10.1.2.3:6379'), {
          code: 'ECONNREFUSED'
        })
      )

      const [, message] = mockLogger.error.mock.calls[0]
      expect(message).toBe(
        '[SERVICE-LIFECYCLE][REDIS][buildRedisClient][FAILURE][ECONNREFUSED][connect ECONNREFUSED 10.1.2.3:6379]'
      )
    })
  })
})
