import { Cluster, Redis } from 'ioredis'

import { errorWithoutDetail } from './logging/error-without-detail.js'
import { logError, logInfo } from './logging/trace-log.js'

const LOG_JOURNEY = 'SERVICE-LIFECYCLE'
const LOG_ENTITY = 'REDIS'

/**
 * Setup Redis and provide a redis client
 *
 * Local development - 1 Redis instance
 * Environments - Elasticache / Redis Cluster with username and password
 */
export function buildRedisClient(redisConfig) {
  const port = 6379
  const db = 0
  const keyPrefix = redisConfig.keyPrefix
  const host = redisConfig.host
  let redisClient

  const credentials =
    redisConfig.username === ''
      ? {}
      : {
          username: redisConfig.username,
          password: redisConfig.password
        }
  const tls = redisConfig.useTLS ? { tls: {} } : {}

  if (redisConfig.useSingleInstanceCache) {
    redisClient = new Redis({
      port,
      host,
      db,
      keyPrefix,
      ...credentials,
      ...tls
    })
  } else {
    redisClient = new Cluster(
      [
        {
          host,
          port
        }
      ],
      {
        keyPrefix,
        slotsRefreshTimeout: 10000,
        dnsLookup: (address, callback) => callback(null, address),
        redisOptions: {
          db,
          ...credentials,
          ...tls
        }
      }
    )
  }

  redisClient.on('connect', () => {
    logInfo({
      journey: LOG_JOURNEY,
      entity: LOG_ENTITY,
      fn: 'buildRedisClient',
      message: 'CONNECTED'
    })
  })

  redisClient.on('error', (error) => {
    // Connection errors can embed the cache host address, so only the type and code are kept.
    logError({
      journey: LOG_JOURNEY,
      entity: LOG_ENTITY,
      fn: 'buildRedisClient',
      message: 'FAILURE',
      error: errorWithoutDetail(error, 'Redis connection error')
    })
  })

  return redisClient
}
