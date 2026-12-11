/** An expected failure: printed as a message and an optional hint, never as a stack trace. */
export class CliError extends Error {
  readonly hint: string | undefined;
  /** Command-line usage errors exit with 2; everything else with 1. */
  readonly usage: boolean;

  constructor(
    message: string,
    options: { hint?: string; usage?: boolean } = {},
  ) {
    super(message);
    this.name = 'CliError';
    this.hint = options.hint;
    this.usage = options.usage ?? false;
  }
}
