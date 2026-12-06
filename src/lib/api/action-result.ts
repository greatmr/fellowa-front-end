import { ApiError } from '@/lib/api/errors'

/** Serializable outcome for a server action called by a React Query hook. */
export type ApiActionResult<T> =
  | { ok: true; data: T }
  | {
      ok: false
      status?: number
      code?: string
      isNetworkError?: boolean
      retryAfterSeconds?: number
      /** What the API said, only when the action asked to expose it. */
      messages?: string[]
    }

/**
 * Run a server-action operation and fold any failure into a serializable
 * result. `mapError` lets a feature turn its own error class into a stable
 * `code`; anything unrecognized becomes a bare `{ ok: false }`.
 */
export async function runApiAction<T>(
  operation: () => Promise<T>,
  mapError?: (error: unknown) => { code: string } | undefined,
  /**
   * `exposeMessages`: also return the API's own messages, for an owner's
   * form that shows them beside its translated error. Off by default: a
   * message may say more than the caller should see.
   */
  options: { exposeMessages?: boolean } = {}
): Promise<ApiActionResult<T>> {
  try {
    return { ok: true, data: await operation() }
  } catch (error) {
    if (error instanceof ApiError) {
      return {
        ok: false,
        status: error.status,
        code: error.code,
        isNetworkError: error.isNetworkError,
        ...(error.retryAfterSeconds === undefined
          ? {}
          : { retryAfterSeconds: error.retryAfterSeconds }),
        ...(options.exposeMessages ? { messages: error.messages } : {}),
      }
    }
    const mapped = mapError?.(error)
    return mapped ? { ok: false, code: mapped.code } : { ok: false }
  }
}

export function unwrapApiActionResult<T>(result: ApiActionResult<T>): T {
  if (result.ok) return result.data
  throw new ApiError({
    message: result.messages?.[0] ?? 'API request failed',
    status: result.status,
    code: result.code,
    // Only what the API said: no placeholder text passes for its message.
    messages: result.messages ?? [],
    isNetworkError: result.isNetworkError,
    retryAfterSeconds: result.retryAfterSeconds,
  })
}
