/**
 * Why a generation failed, in terms the rest of the server can act on:
 * - temporary     might work if tried again (network, 5xx, unusable output)
 * - timeout       no complete answer in time
 * - rate-limited  over the provider's limits: asking again makes it worse
 * - permanent     will fail the same way every time (bad key, bad request)
 */
export type LLMErrorKind =
  | "temporary"
  | "timeout"
  | "rate-limited"
  | "permanent";

/**
 * Only a provider knows what its status codes mean, so it picks the kind and
 * everything above it reads the kind, never a status code.
 */
export class LLMError extends Error {
  readonly kind: LLMErrorKind;

  constructor(kind: LLMErrorKind, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "LLMError";
    this.kind = kind;
  }
}
