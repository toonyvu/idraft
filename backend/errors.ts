/**
 * An expected failure with an HTTP status and a message that is safe to show
 * to the user, e.g. "It's the hunter side's turn." The global error handler in
 * server.ts sends these as { message } with their status; anything else
 * becomes a generic 500.
 */
export class HttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}
