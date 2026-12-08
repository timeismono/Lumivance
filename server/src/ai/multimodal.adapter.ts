/**
 * Multimodal adapters (P13).
 * Current love-study OpenAI-compatible gateway returned 404 for
 * /images/generations and /audio/transcriptions (verified 2026-12-08).
 * These classes define the contract without pretending success.
 */

export type ImageGenerationRequest = {
  prompt: string;
  size?: string;
  model?: string;
};

export type ImageGenerationResult = {
  ok: false;
  code: 'PROVIDER_UNSUPPORTED' | 'NOT_CONFIGURED';
  message: string;
};

export type VisionRequest = {
  prompt: string;
  imageBase64: string;
  mimeType: string;
  model?: string;
};

export class ImageGenerationAdapter {
  async generate(_req: ImageGenerationRequest): Promise<ImageGenerationResult> {
    return {
      ok: false,
      code: 'PROVIDER_UNSUPPORTED',
      message:
        'Image generation endpoint not available on configured gateway (404). Do not use stock photos as fake generations.',
    };
  }
}

export class VisionAdapter {
  async understand(_req: VisionRequest): Promise<ImageGenerationResult> {
    return {
      ok: false,
      code: 'PROVIDER_UNSUPPORTED',
      message:
        'Vision/image-understanding path not verified on configured gateway yet.',
    };
  }
}

export class SpeechAdapter {
  async transcribe(): Promise<ImageGenerationResult> {
    return {
      ok: false,
      code: 'PROVIDER_UNSUPPORTED',
      message: 'Audio transcription endpoint not available (404).',
    };
  }
}
