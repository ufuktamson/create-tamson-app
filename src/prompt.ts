import {
  clearScreenDown,
  emitKeypressEvents,
  type Key,
  moveCursor,
} from 'node:readline';
import { createInterface, type Interface } from 'node:readline/promises';
import type { Readable, Writable } from 'node:stream';
import { styleText } from 'node:util';

interface Choice<T> {
  label: string;
  description?: string;
  value: T;
}

export interface Prompter {
  /** A text answer; on a terminal the suggestion is pre-filled and editable. */
  text(question: string, fallback?: string): Promise<string>;
  /** Arrow keys on a terminal, option numbers otherwise. */
  choose<T>(question: string, choices: readonly Choice<T>[]): Promise<T>;
  /** Releases the terminal; must be called before a child process reads it. */
  close(): void;
}

interface RawInput {
  isTTY?: boolean;
  isRaw?: boolean;
  setRawMode?: (mode: boolean) => unknown;
}

const abortError = () =>
  Object.assign(new Error('Cancelled'), { name: 'AbortError' });

export function createPrompter(
  input: Readable,
  output: Writable,
  plain = false,
): Prompter {
  const raw = input as Readable & RawInput;
  const screen = output as Writable & {
    isTTY?: boolean;
    columns?: number;
    rows?: number;
  };
  const tty = Boolean(
    !plain &&
    raw.isTTY &&
    screen.isTTY &&
    (screen.columns ?? 80) >= 42 &&
    (screen.rows ?? 24) >= 18 &&
    typeof raw.setRawMode === 'function',
  );
  const style = (format: Parameters<typeof styleText>[0], text: string) =>
    plain ? text : styleText(format, text, { stream: output });
  const width = () => Math.max(1, (screen.columns ?? 80) - 1);
  const wrap = (text: string, prefix = '') => {
    const limit = Math.max(1, width() - prefix.length);
    const lines: string[] = [];
    let line = '';
    for (const word of text.split(/\s+/)) {
      if (line && line.length + word.length + 1 > limit) {
        lines.push(line);
        line = '';
      }
      const chars = Array.from(word);
      while (chars.length > limit) lines.push(chars.splice(0, limit).join(''));
      line += (line ? ' ' : '') + chars.join('');
    }
    lines.push(line);
    return lines.map(
      (value, index) =>
        (index === 0 ? prefix : ' '.repeat(prefix.length)) + value,
    );
  };
  const question = (text: string) =>
    `${style('cyan', '?')} ${style('bold', text)}`;

  // One reader for the whole session, so that no buffered answer is lost.
  let rl: Interface | undefined;
  // Ctrl+C rejects the pending question (AbortError) instead of pausing the terminal.
  const cancel = new AbortController();
  const reader = () => {
    if (!rl) {
      rl = createInterface({ input, output, terminal: tty });
      rl.on('SIGINT', () => {
        cancel.abort();
      });
    }
    return rl;
  };
  const ask = async (prompt: string, prefill = '') => {
    const lines = reader();
    const pending = lines.question(prompt, { signal: cancel.signal });
    if (tty && prefill) lines.write(prefill);
    return (await pending).trim().replaceAll('\u0000', '');
  };

  const chooseWithKeys = <T>(
    text: string,
    choices: readonly Choice<T>[],
  ): Promise<Choice<T>> =>
    new Promise((resolve, reject) => {
      let index = 0;
      let height = 0;
      const draw = () => {
        if (height > 0) {
          moveCursor(output, 0, -height);
          clearScreenDown(output);
        }
        const selected = choices[index];
        const lines = [
          ...wrap(text, '? ').map((line) => style('bold', line)),
          ...wrap('Up/down: move  Enter: choose').map((line) =>
            style('dim', line),
          ),
          ...choices.flatMap((choice, position) => {
            const lines = wrap(choice.label, position === index ? '❯ ' : '  ');
            return position === index
              ? lines.map((line) => style('cyan', line))
              : lines;
          }),
          ...(selected?.description
            ? wrap(selected.description).map((line) => style('dim', line))
            : []),
        ];
        output.write(`${lines.join('\n')}\n`);
        height = lines.length;
      };
      const wasRaw = Boolean(raw.isRaw);
      const finish = (settle: () => void) => {
        input.off('keypress', onKeypress);
        raw.setRawMode?.(wasRaw);
        input.pause();
        moveCursor(output, 0, -height);
        clearScreenDown(output);
        output.write('\u001b[?25h');
        settle();
      };
      const onKeypress = (_: string, key: Key = {}) => {
        if (key.ctrl && key.name === 'c') {
          finish(() => {
            reject(abortError());
          });
          return;
        }
        if (key.name === 'up')
          index = (index - 1 + choices.length) % choices.length;
        else if (key.name === 'down') index = (index + 1) % choices.length;
        else if (key.name === 'return') {
          const chosen = choices[index];
          if (chosen) {
            finish(() => {
              resolve(chosen);
            });
            return;
          }
        }
        draw();
      };
      emitKeypressEvents(input);
      raw.setRawMode?.(true);
      input.resume();
      output.write('\u001b[?25l');
      input.on('keypress', onKeypress);
      draw();
    });

  return {
    async text(text, fallback) {
      for (;;) {
        const prompt = tty
          ? `${question(text)} `
          : `${question(text)}${fallback ? ` (${fallback})` : ''}: `;
        const answer = await ask(prompt, fallback);
        const value = answer === '' ? (fallback ?? '') : answer;
        if (value !== '') return value;
      }
    },
    async choose(text, choices) {
      if (tty) {
        const chosen = await chooseWithKeys(text, choices);
        output.write(
          `${style('green', '✔')} ${text} ${style('cyan', chosen.label)}\n`,
        );
        return chosen.value;
      }
      output.write(`${question(text)}\n`);
      choices.forEach((choice, index) => {
        output.write(wrap(choice.label, `  ${index + 1}) `).join('\n') + '\n');
        if (choice.description)
          output.write(wrap(choice.description, '     ').join('\n') + '\n');
      });
      for (;;) {
        const answer = await ask(`Choose 1-${choices.length}: `);
        const choice = choices[Number(answer) - 1];
        if (/^\d+$/.test(answer) && choice) return choice.value;
      }
    },
    close: () => {
      rl?.close();
    },
  };
}
