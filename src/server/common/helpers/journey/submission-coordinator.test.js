import { config } from '#/config/config.js'
import * as redisClient from '#/server/common/helpers/redis-client.js'
import {
  createMemorySubmissionCoordinator,
  createRedisSubmissionCoordinator,
  submissionCoordinator
} from './submission-coordinator.js'

function fakeRedis() {
  const entries = new Map()
  return {
    async set(key, value, _expiryMode, _ttl, condition) {
      if (condition === 'NX' && entries.has(key)) {
        return null
      }
      entries.set(key, value)
      return 'OK'
    },
    async get(key) {
      return entries.get(key) ?? null
    },
    async eval(script, _keyCount, key, expected, replacement) {
      if (entries.get(key) !== expected) {
        return 0
      }
      if (script.includes("redis.call('DEL'")) {
        entries.delete(key)
      } else {
        entries.set(key, replacement)
      }
      return 1
    }
  }
}

describe.each([
  ['memory', () => createMemorySubmissionCoordinator()],
  ['Redis', () => createRedisSubmissionCoordinator(fakeRedis())]
])('%s submission coordinator', (_name, create) => {
  test('allows one claimant and shares the completed result', async () => {
    const coordinator = create()
    const [first, second] = await Promise.all([
      coordinator.claim('record'),
      coordinator.claim('record')
    ])
    expect(first).toBeTruthy()
    expect(second).toBeUndefined()
    expect((await coordinator.get('record')).status).toBe('pending')
    expect(await coordinator.complete('record', 'wrong-token', {})).toBe(false)
    await coordinator.release('record', 'wrong-token')
    expect(await coordinator.claim('record')).toBeUndefined()

    const result = { submittedRecordId: 'record', version: 7 }
    expect(await coordinator.complete('record', first, result)).toBe(true)
    expect(await coordinator.get('record')).toEqual({
      status: 'complete',
      result
    })
    expect(await coordinator.claim('record')).toBeUndefined()
  })

  test('allows retry after the owner releases an unsuccessful attempt', async () => {
    const coordinator = create()
    const first = await coordinator.claim('record')
    await coordinator.release('record', first)
    expect(await coordinator.get('record')).toBeUndefined()
    expect(await coordinator.claim('record')).toBeTruthy()
  })
})

test('shares Redis claims and completed results across coordinator instances', async () => {
  const client = fakeRedis()
  const first = createRedisSubmissionCoordinator(client)
  const second = createRedisSubmissionCoordinator(client)
  const token = await first.claim('record')

  expect(await second.claim('record')).toBeUndefined()
  expect(await first.complete('record', token, { version: 7 })).toBe(true)
  expect(await second.get('record')).toEqual({
    status: 'complete',
    result: { version: 7 }
  })
})

test('expires a memory claim and rejects its former owner', async () => {
  const clock = vi.spyOn(Date, 'now').mockReturnValue(0)
  try {
    const coordinator = createMemorySubmissionCoordinator()
    const expiredToken = await coordinator.claim('record')
    clock.mockReturnValue(4 * 60 * 60 * 1000 + 1)

    expect(await coordinator.get('record')).toBeUndefined()
    const currentToken = await coordinator.claim('record')
    expect(currentToken).not.toBe(expiredToken)
    expect(await coordinator.complete('record', expiredToken, {})).toBe(false)
    await coordinator.release('record', expiredToken)
    expect(await coordinator.claim('record')).toBeUndefined()
    expect(
      await coordinator.complete('record', currentToken, { version: 1 })
    ).toBe(true)
  } finally {
    clock.mockRestore()
  }
})

test('rejects an unexpected Redis claim response', async () => {
  const coordinator = createRedisSubmissionCoordinator({
    set: vi.fn().mockResolvedValue('unexpected')
  })

  await expect(coordinator.claim('record')).rejects.toThrow(
    'Unexpected submission coordination response'
  )
})

test('registers a Redis coordinator and closes its client on server stop', async () => {
  const client = { ...fakeRedis(), quit: vi.fn().mockResolvedValue('OK') }
  const build = vi
    .spyOn(redisClient, 'buildRedisClient')
    .mockReturnValue(client)
  const previousEngine = config.get('session.cache.engine')
  const server = { app: {}, ext: vi.fn() }
  try {
    config.set('session.cache.engine', 'redis')
    submissionCoordinator.plugin.register(server)

    expect(build).toHaveBeenCalledWith(config.get('redis'))
    expect(await server.app.submissionCoordinator.claim('record')).toBeTruthy()
    expect(server.ext).toHaveBeenCalledWith('onPostStop', expect.any(Function))
    await server.ext.mock.calls[0][1]()
    expect(client.quit).toHaveBeenCalledOnce()
  } finally {
    config.set('session.cache.engine', previousEngine)
    build.mockRestore()
  }
})
