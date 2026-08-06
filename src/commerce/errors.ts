/** Sanitized commerce configuration error. Messages describe what is wrong, never a secret value. */
export class CommerceConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CommerceConfigError";
  }
}
