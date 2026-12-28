import { randomUUID } from 'node:crypto'

import { config } from '#/config/config.js'
import { buildRedisClient } from '#/server/common/helpers/redis-client.js'

const retentionMs = 4 * 60 * 60 * 1000
const completeScript = `
  if redis.call('GET', KEYS[1]) ~= ARGV[1] then return 0 end
  redis.call('SET', KEYS[1], ARGV[2], 'PX', ARGV[3])
  return 1
`
const releaseScript = `
  if redis.call('GET', KEYS[1]) ~= ARGV[1] then return 0 end
  return redis.call('DEL', KEYS[1])
`

function pendingValue(token) {
  return JSON.stringify({ status: 'pending', token })
}

export function createMemorySubmissionCoordinator() {
  const entries = new Map()
  function read(key) {
    const entry = entries.get(key)
    if (entry && entry.expiresAt <= Date.now()) {
      entries.delete(key)
      return undefined
    }
    return entry?.value
  }
  return {
    async claim(key) {
      for (const existingKey of entries.keys()) {
        read(existingKey)
      }
      if (read(key)) {
        return undefined
      }
      const token = randomUUID()
      entries.set(key, {
        value: pendingValue(token),
        expiresAt: Date.now() + retentionMs
      })
      return token
    },
    async get(key) {
      const value = read(key)
      return value ? JSON.parse(value) : undefined
    },
    async complete(key, token, result) {
      if (read(key) !== pendingValue(token)) {
        return false
      }
      entries.set(key, {
        value: JSON.stringify({ status: 'complete', result }),
        expiresAt: Date.now() + retentionMs
      })
      return true
    },
    async release(key, token) {
      if (read(key) === pendingValue(token)) {
        entries.delete(key)
      }
    }
  }
}

export function createRedisSubmissionCoordinator(client) {
  return {
    async claim(key) {
      const token = randomUUID()
      const result = await client.set(
        key,
        pendingValue(token),
        'PX',
        retentionMs,
        'NX'
      )
      if (result !== 'OK' && result !== null) {
        throw new Error('Unexpected submission coordination response')
      }
      return result === 'OK' ? token : undefined
    },
    async get(key) {
      const value = await client.get(key)
      return value === null ? undefined : JSON.parse(value)
    },
    async complete(key, token, result) {
      return (
        (await client.eval(
          completeScript,
          1,
          key,
          pendingValue(token),
          JSON.stringify({ status: 'complete', result }),
          retentionMs
        )) === 1
      )
    },
    async release(key, token) {
      await client.eval(releaseScript, 1, key, pendingValue(token))
    }
  }
}

export const submissionCoordinator = {
  plugin: {
    name: 'submission-coordinator',
    register(server) {
      if (config.get('session.cache.engine') === 'redis') {
        const client = buildRedisClient(config.get('redis'))
        server.app.submissionCoordinator =
          createRedisSubmissionCoordinator(client)
        server.ext('onPostStop', async () => client.quit())
      } else {
        server.app.submissionCoordinator = createMemorySubmissionCoordinator()
      }
    }
  }
}
