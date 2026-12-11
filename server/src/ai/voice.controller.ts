import {
  Controller,
  Headers,
  HttpException,
  Logger,
  Post,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { IdentityService } from '../identity/identity.service';
import { ModelCenterService } from './model-center.service';
import {
  ASR_MAX_AUDIO_BYTES,
  AsrError,
  parseMultipartAudio,
  transcribeAudio,
  validateAudio,
} from './voice-transcribe';
import { sharedLocalAsr } from './local-asr';

/**
 * POST /v1/ai/voice/transcribe — cloud ASR fallback for phones without a
 * system speech-recognition service. Authenticated like the model center;
 * audio is forwarded in memory to the configured gateway and discarded.
 */
@Controller('v1/ai/voice')
export class VoiceController {
  private readonly logger = new Logger(VoiceController.name);

  constructor(
    private readonly identity: IdentityService,
    private readonly center: ModelCenterService,
  ) {}

  @Post('transcribe')
  async transcribe(
    @Headers('authorization') authorization: string | undefined,
    @Headers('x-audio-duration-ms') durationHeader: string | undefined,
    @Req() req: Request,
  ) {
    const me = await this.identity.me(authorization);
    if (!me) throw new UnauthorizedException({ code: 'UNAUTHENTICATED' });

    const startedAt = Date.now();
    const durationMs = Number(durationHeader);
    try {
      const body = await readBody(req, ASR_MAX_AUDIO_BYTES + 64 * 1024);
      const audio = parseMultipartAudio(body, req.headers['content-type']);
      validateAudio(audio, Number.isFinite(durationMs) ? durationMs : undefined);
      // Default: local faster-whisper on this PC (zero key/quota, audio
      // stays on the machine). Cloud gateway transcription is only an
      // opt-in fallback when LUMIVANCE_ASR_MODEL is explicitly configured,
      // because the owner's gateway has no speech model.
      let result: { text: string; model: string; source: string };
      try {
        const text = await sharedLocalAsr().transcribe(audio);
        if (!text) {
          throw new AsrError('ASR_EMPTY', '没有识别到内容，请靠近麦克风再说一次', 422);
        }
        result = {
          text,
          model: process.env.LUMIVANCE_ASR_LOCAL_MODEL?.trim() || 'small',
          source: 'local_faster_whisper',
        };
      } catch (localError) {
        const cloudModel = process.env.LUMIVANCE_ASR_MODEL?.trim();
        if (!cloudModel || (localError instanceof AsrError && localError.code === 'ASR_EMPTY')) {
          throw localError;
        }
        const gateway = this.center.resolveAsrGateway(me.userId, me.spaceId);
        result = await transcribeAudio(audio, gateway, {
          model: cloudModel,
          durationMs: Number.isFinite(durationMs) ? durationMs : undefined,
        });
      }
      // Audit: outcome + model + durations only, never content or audio.
      this.logger.log(
        `asr ok model=${result.model} source=${result.source} audioMs=${
          Number.isFinite(durationMs) ? Math.round(durationMs) : 'unknown'
        } elapsedMs=${Date.now() - startedAt}`,
      );
      return { ok: true, text: result.text, model: result.model, source: result.source };
    } catch (error) {
      if (error instanceof AsrError) {
        this.logger.warn(
          `asr failed code=${error.code} elapsedMs=${Date.now() - startedAt}`,
        );
        throw new HttpException(
          { code: error.code, message: error.message },
          error.httpStatus,
        );
      }
      this.logger.warn(`asr failed code=UNKNOWN elapsedMs=${Date.now() - startedAt}`);
      throw new HttpException(
        { code: 'ASR_UPSTREAM_FAILED', message: '语音转写失败，请稍后重试' },
        502,
      );
    }
  }
}

function readBody(req: Request, limit: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > limit) {
        reject(
          new AsrError('AUDIO_TOO_LARGE', '录音超过大小上限，请缩短后重试', 413),
        );
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', () =>
      reject(new AsrError('AUDIO_MISSING', '录音上传中断，请重试', 400)),
    );
  });
}
