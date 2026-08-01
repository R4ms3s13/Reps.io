import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsNotEmpty,
  IsNumber,
  IsPositive,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';

export class WorkoutSetDto {
  @IsString() @IsNotEmpty() exercise: string;
  @IsNumber() @IsPositive() sets: number;
  @IsNumber() @IsPositive() reps: number;
  @IsNumber() @Min(0) weight: number;
}

export class CreateWorkoutDto {
  @IsString() @IsNotEmpty() userId: string;
  @IsDateString() date: string;
  @IsNumber() @IsPositive() bodyWeight: number;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => WorkoutSetDto)
  workout: WorkoutSetDto[];
}
