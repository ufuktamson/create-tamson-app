import { createInterface } from 'node:readline/promises';
import type { Readable, Writable } from 'node:stream';

export interface Prompter {
  text(question: string, fallback?: string): Promise<string>;
  choose<T>(
    question: string,
    choices: readonly { label: string; value: T }[],
  ): Promise<T>;
  /** Releases the terminal; must be called before a child process reads it. */
  close(): void;
}

export function createPrompter(input: Readable, output: Writable): Prompter {
  const rl = createInterface({ input, output });
  // Ctrl+C rejects the pending question (AbortError) instead of pausing the terminal.
  const cancel = new AbortController();
  rl.on('SIGINT', () => {
    cancel.abort();
  });
  const ask = async (question: string, fallback?: string) => {
    const prompt = fallback ? `${question} (${fallback}): ` : `${question}: `;
    const answer = (await rl.question(prompt, { signal: cancel.signal }))
      .trim()
      .replaceAll('\u0000', '');
    return answer === '' ? (fallback ?? '') : answer;
  };
  return {
    async text(question, fallback) {
      for (;;) {
        const answer = await ask(question, fallback);
        if (answer !== '') return answer;
      }
    },
    async choose(question, choices) {
      output.write(`${question}\n`);
      choices.forEach((choice, index) =>
        output.write(`  ${index + 1}) ${choice.label}\n`),
      );
      for (;;) {
        const answer = await ask(`Choose 1-${choices.length}`);
        const choice = choices[Number(answer) - 1];
        if (/^\d+$/.test(answer) && choice) return choice.value;
      }
    },
    close: () => {
      rl.close();
    },
  };
}
