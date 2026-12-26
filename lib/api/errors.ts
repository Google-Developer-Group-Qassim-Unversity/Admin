import type { ApiError } from "@/lib/api-types";

/**
 * A failed request, as an exception.
 *
 * The old `lib/api.ts` returned `ApiResponse<T>` and left every caller to
 * unwrap it. Nearly all of them did that with `throw new Error(result.error.message)`,
 * which dropped `status`, `isNotFound` and friends on the floor - so
 * `QueryProvider`'s retry rule (`error instanceof ApiRequestError && error.isNotFound`)
 * almost never matched, and react-query retried permanent 404s three times.
 * Throwing this from the request itself is what makes that rule work.
 */
export class ApiRequestError extends Error {
  readonly status: number;
  /** The backend's `code`, e.g. `card_signature_invalid`. Switch on this, not on the message. */
  readonly code?: string;
  readonly isValidationError: boolean;
  readonly isServerError: boolean;
  readonly isNotFound: boolean;

  constructor(error: ApiError) {
    super(error.message);
    this.name = "ApiRequestError";
    this.status = error.status;
    this.code = error.code;
    this.isValidationError = error.isValidationError ?? false;
    this.isServerError = error.isServerError ?? false;
    this.isNotFound = error.isNotFound ?? false;
  }

  /**
   * The person lacks the permission. The backend also answers 403 with a bare "Forbidden" when it
   * couldn't verify the sign-in token; a retry sends a fresh token, so that one isn't final.
   */
  get isNotAllowed(): boolean {
    return this.status === 403 && this.message !== "Forbidden";
  }

  /** Whether the user should be told to contact support rather than retry. */
  get shouldContactSupport(): boolean {
    return this.isValidationError || this.isServerError;
  }
}

/** True for a failure the user cannot fix by retrying. */
export function shouldContactSupport(error: unknown): boolean {
  if (error instanceof ApiRequestError) {
    return error.shouldContactSupport;
  }
  if (typeof error === "object" && error !== null) {
    const { isValidationError, isServerError } = error as Partial<ApiError>;
    return isValidationError === true || isServerError === true;
  }
  return false;
}

/** The message to show for any thrown value, API error or not. */
export function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}
