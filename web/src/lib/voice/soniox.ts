/** One stream to Soniox (docs/plan/39-voice-input.md): PCM sound in, words back as they are said. */
export interface Heard {
  /** Words that will not change. */
  final: string;
  /** Words still being made out, which the next answer replaces. */
  draft: string;
}

/** Marks Soniox puts among the words: a finished phrase, a finished stream. */
const MARKS = new Set(['<end>', '<fin>']);

/** The owner's languages, as hints: Soniox makes out any of its languages, these first. */
const hints = () =>
  [...new Set(navigator.languages.map((tag) => tag.split('-')[0]!.toLowerCase()))].slice(0, 3);

export class SonioxStream {
  private socket: WebSocket;
  private final = '';
  /** Sound said before the stream opened, sent once it does. */
  private waiting: ArrayBuffer[] = [];
  /** Resolves when Soniox has said the last words, or the stream broke. */
  readonly done: Promise<void>;

  constructor(
    stream: { url: string; key: string; model: string },
    rate: number,
    heard: (words: Heard) => void,
    failed: (message: string) => void,
  ) {
    let finish = () => {};
    this.done = new Promise((resolve) => (finish = resolve));
    this.socket = new WebSocket(stream.url, ['soniox-api-key', stream.key]);
    this.socket.binaryType = 'arraybuffer';
    this.socket.onopen = () => {
      this.socket.send(
        JSON.stringify({
          model: stream.model,
          audio_format: 'pcm_s16le',
          sample_rate: rate,
          num_channels: 1,
          language_hints: hints(),
          enable_endpoint_detection: true,
        }),
      );
      for (const sound of this.waiting.splice(0)) this.socket.send(sound);
      if (this.ending) this.socket.send('');
    };
    this.socket.onmessage = (event: MessageEvent<string>) => {
      const answer = JSON.parse(event.data) as {
        tokens?: { text: string; is_final: boolean }[];
        finished?: boolean;
        error_message?: string;
      };
      if (answer.error_message) failed(`Soniox: ${answer.error_message}`);
      let draft = '';
      for (const token of answer.tokens ?? []) {
        if (MARKS.has(token.text)) continue;
        if (token.is_final) this.final += token.text;
        else draft += token.text;
      }
      heard({ final: this.final, draft });
      if (answer.finished) this.socket.close();
    };
    this.socket.onerror = () => failed('Could not reach Soniox.');
    this.socket.onclose = () => finish();
  }

  private ending = false;

  /** Sends sound as 16-bit PCM, held back until the stream is open. */
  send(samples: Float32Array) {
    const pcm = new Int16Array(samples.length);
    for (let index = 0; index < samples.length; index++)
      pcm[index] = Math.max(-1, Math.min(1, samples[index]!)) * 0x7fff;
    if (this.socket.readyState === WebSocket.OPEN) this.socket.send(pcm.buffer);
    else this.waiting.push(pcm.buffer);
  }

  /** No more sound: Soniox says its last words, then closes. */
  end() {
    if (this.socket.readyState === WebSocket.OPEN) this.socket.send('');
    else if (this.socket.readyState === WebSocket.CONNECTING) this.ending = true;
    else this.socket.close();
  }

  close() {
    this.socket.close();
  }
}
