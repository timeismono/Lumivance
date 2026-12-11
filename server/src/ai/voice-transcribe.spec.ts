import {
  AsrError,
  parseMultipartAudio,
  transcribeAudio,
  type AsrGateway,
} from './voice-transcribe';

const gateway: AsrGateway = {
  baseUrl: 'https://gateway.example.test/v1',
  apiKey: 'test-key',
  source: 'system_env',
};

function multipart(filename = 'voice.m4a', data = Buffer.from([1, 2, 3])) {
  const boundary = '----lumitest';
  const head = Buffer.from(
    `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${filename}"\r\nContent-Type: audio/mp4\r\n\r\n`,
  );
  const tail = Buffer.from(`\r\n--${boundary}--\r\n`);
  return {
    body: Buffer.concat([head, data, tail]),
    contentType: `multipart/form-data; boundary=${boundary}`,
  };
}

describe('voice transcribe', () => {
  it('parses a single-file multipart body binary-safely', () => {
    const { body, contentType } = multipart('voice.m4a', Buffer.from([0, 13, 10, 255]));
    const parsed = parseMultipartAudio(body, contentType);
    expect(parsed.filename).toBe('voice.m4a');
    expect(parsed.contentType).toBe('audio/mp4');
    expect([...parsed.data]).toEqual([0, 13, 10, 255]);
  });

  it('forwards to gateway /audio/transcriptions and returns text', async () => {
    const fetchFn = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ text: '给妈妈打电话' }),
    });
    const result = await transcribeAudio(
      { data: Buffer.from([1]), filename: 'voice.m4a', contentType: 'audio/mp4' },
      gateway,
      { fetchFn: fetchFn as unknown as typeof fetch },
    );
    expect(result.text).toBe('给妈妈打电话');
    expect(result.model).toBe('whisper-1');
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe('https://gateway.example.test/v1/audio/transcriptions');
    expect(init.headers.Authorization).toBe('Bearer test-key');
    expect(init.body).toBeInstanceOf(FormData);
  });

  it('reports unsupported model with actionable code', async () => {
    const fetchFn = jest.fn().mockResolvedValue({
      ok: false,
      status: 404,
      text: async () =>
        JSON.stringify({ error: { message: 'model whisper-1 not found' } }),
    });
    await expect(
      transcribeAudio(
        { data: Buffer.from([1]), filename: 'voice.m4a', contentType: 'audio/mp4' },
        gateway,
        { fetchFn: fetchFn as unknown as typeof fetch },
      ),
    ).rejects.toMatchObject({ code: 'ASR_MODEL_UNSUPPORTED' });
  });

  it('rejects when no gateway configured', async () => {
    await expect(
      transcribeAudio(
        { data: Buffer.from([1]), filename: 'voice.m4a', contentType: 'audio/mp4' },
        null,
      ),
    ).rejects.toMatchObject({ code: 'ASR_NOT_CONFIGURED' });
  });

  it('rejects oversized / overlong / unsupported audio before upstream', async () => {
    const fetchFn = jest.fn();
    await expect(
      transcribeAudio(
        { data: Buffer.alloc(11 * 1024 * 1024), filename: 'voice.m4a', contentType: 'audio/mp4' },
        gateway,
        { fetchFn: fetchFn as unknown as typeof fetch },
      ),
    ).rejects.toMatchObject({ code: 'AUDIO_TOO_LARGE' });
    await expect(
      transcribeAudio(
        { data: Buffer.from([1]), filename: 'voice.m4a', contentType: 'audio/mp4' },
        gateway,
        { durationMs: 120_000, fetchFn: fetchFn as unknown as typeof fetch },
      ),
    ).rejects.toMatchObject({ code: 'AUDIO_TOO_LONG' });
    await expect(
      transcribeAudio(
        { data: Buffer.from([1]), filename: 'voice.exe', contentType: 'application/octet-stream' },
        gateway,
        { fetchFn: fetchFn as unknown as typeof fetch },
      ),
    ).rejects.toBeInstanceOf(AsrError);
    expect(fetchFn).not.toHaveBeenCalled();
  });
});
