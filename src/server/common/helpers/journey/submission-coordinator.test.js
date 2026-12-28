import {
  createMemorySubmissionCoordinator,
  createRedisSubmissionCoordinator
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
