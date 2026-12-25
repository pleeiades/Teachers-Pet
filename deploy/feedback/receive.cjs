// Takes a message from the app and stores it. It can add to the table but not read it.
// Never log the message: logs outlive the 30 days.
const { randomUUID } = require('node:crypto')
const { DynamoDBClient, PutItemCommand } = require('@aws-sdk/client-dynamodb')

const db = new DynamoDBClient()
const DAY = 86_400

// The same rules as src/feedback/message.ts. tests/feedback.test.ts compares them.
const TYPES = ['idea', 'problem', 'other']
const ABOUT = ['app', 'board', 'worksheet', 'graph', 'story', 'topic']

function check(body) {
  if (body.length > 10_000) return null
  let value
  try {
    value = JSON.parse(body)
  } catch {
    return null
  }
  const { type, about, text } = value ?? {}
  if (!TYPES.includes(type) || !ABOUT.includes(about) || typeof text !== 'string') return null
  const tidy = text.trim()
  return tidy === '' || tidy.length > 2000 ? null : { type, about, text: tidy }
}

// CloudFront doesn't add the site's headers to errors, so a refusal carries its own.
const refuse = (statusCode) => ({
  statusCode,
  headers: {
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
    'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
    'X-Content-Type-Options': 'nosniff',
  },
})

exports.handler = async (event) => {
  if (event.requestContext.http.method !== 'POST') return refuse(405)
  const body = event.body ?? ''
  const message = check(event.isBase64Encoded ? Buffer.from(body, 'base64').toString('utf8') : body)
  if (!message) return refuse(400)

  const now = Math.floor(Date.now() / 1000)
  await db.send(
    new PutItemCommand({
      TableName: process.env.TABLE,
      Item: {
        id: { S: randomUUID() },
        type: { S: message.type },
        about: { S: message.about },
        text: { S: message.text },
        receivedAt: { N: String(now) },
        deleteAt: { N: String(now + 30 * DAY) },
      },
    }),
  )
  return { statusCode: 202 }
}
