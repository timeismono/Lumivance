import { IsString, MaxLength, MinLength } from 'class-validator';

export class CreateDevRecordDto {
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  note!: string;
}
