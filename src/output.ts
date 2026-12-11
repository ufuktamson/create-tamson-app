import { CliError } from './errors.ts';

export interface TextOutput {
  write(text: string): unknown;
}

export interface Reporter {
  line(text?: string): void;
  welcome(): void;
  step(index: number, total: number, text: string): void;
  detail(label: string, value: string): void;
  success(text: string): void;
  warn(text: string): void;
  error(error: unknown): void;
}

const codes = {
  bold: 1,
  dim: 2,
  red: 31,
  green: 32,
  yellow: 33,
  cyan: 36,
} as const;

/** Colors only when the stream is a terminal and NO_COLOR is unset (https://no-color.org). */
export function createReporter(
  stdout: TextOutput,
  stderr: TextOutput,
  color: boolean,
): Reporter {
  const paint = (code: keyof typeof codes, text: string) =>
    color ? `\u001B[${codes[code]}m${text}\u001B[0m` : text;
  return {
    welcome: () => {
      stdout.write(paint('bold', 'Tamson Starter Kits') + '\n');
      stdout.write('Start with working code. Learn what powers it.\n\n');
    },
    line: (text = '') => stdout.write(`${text}\n`),
    step: (index, total, text) =>
      stdout.write(`\n${paint('cyan', `[${index}/${total}]`)} ${text}\n`),
    detail: (label, value) =>
      stdout.write(`  ${paint('dim', label.padEnd(10))} ${value}\n`),
    success: (text) =>
      stdout.write(`\n${paint('green', '✔')} ${paint('bold', text)}\n`),
    warn: (text) => stderr.write(`${paint('yellow', '!')} ${text}\n`),
    error: (error) => {
      const message = error instanceof Error ? error.message : String(error);
      stderr.write(`\n${paint('red', '✖')} ${message}\n`);
      if (error instanceof CliError && error.hint)
        stderr.write(`  ${error.hint.replaceAll('\n', '\n  ')}\n`);
      else if (
        !(error instanceof CliError) &&
        error instanceof Error &&
        error.stack
      ) {
        stderr.write(`${paint('dim', error.stack)}\n`);
      }
    },
  };
}
