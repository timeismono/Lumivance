import { Body, Controller, Post } from '@nestjs/common';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import {
  ImageGenerationAdapter,
  SpeechAdapter,
  VisionAdapter,
} from './multimodal.adapter';

class ImageGenDto {
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  prompt!: string;

  @IsOptional()
  @IsString()
  size?: string;
}

@Controller('v1/ai/multimodal')
export class MultimodalController {
  private readonly images = new ImageGenerationAdapter();
  private readonly vision = new VisionAdapter();
  private readonly speech = new SpeechAdapter();

  @Post('images/generations')
  generate(@Body() body: ImageGenDto) {
    return this.images.generate(body);
  }

  @Post('vision/understand')
  visionUnderstand() {
    return this.vision.understand({
      prompt: '',
      imageBase64: '',
      mimeType: 'image/jpeg',
    });
  }

  @Post('audio/transcribe')
  transcribe() {
    return this.speech.transcribe();
  }
}
