import { sha256 } from '../storage/assets.ts'
import type { FeedbackMessage } from './message.ts'

/**
 * The only place in the app that sends anything, and only when a teacher
 * presses Send. It sends the message they typed and nothing else.
 */
export async function sendFeedback(message: FeedbackMessage): Promise<void> {
  const body = new TextEncoder().encode(JSON.stringify(message))
  const response = await fetch('/api/feedback', {
    method: 'POST',
    // CloudFront needs the hash to sign the request it passes on.
    headers: { 'Content-Type': 'application/json', 'x-amz-content-sha256': await sha256(body.buffer) },
    body,
    credentials: 'omit',
    signal: AbortSignal.timeout(15_000),
  })
  // The app's own page can come back for an unknown address, so check for the exact answer.
  if (response.status !== 202) throw new Error(`Feedback was not accepted (${response.status})`)
}
