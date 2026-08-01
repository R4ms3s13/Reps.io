import { IsIn, IsNumber, IsOptional, IsString, Max, Min } from 'class-validator';

export class UpdateUserDto {
  @IsString() @IsOptional() firstName?: string;
  @IsString() @IsOptional() lastName?: string;
  @IsIn(['masculino', 'femenino', 'otro']) @IsOptional() gender?: string;
  @IsNumber() @Min(0) @Max(120) @IsOptional() age?: number;
  @IsNumber() @Min(0) @IsOptional() weight?: number;
  @IsNumber() @Min(0) @IsOptional() height?: number;
  @IsString() @IsOptional() favoriteExercise?: string;
  @IsString() @IsOptional() country?: string;
  @IsString() @IsOptional() gym?: string;
}
