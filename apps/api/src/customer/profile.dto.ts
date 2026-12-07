import { IsInt, IsString, Matches, Max, MaxLength, Min } from 'class-validator';

export class Profile {
  @IsInt() @Min(0) @Max(2147483646) revision: number;
  @IsString() @MaxLength(100) name: string;
  @IsString() @Matches(/^(?:[+\d][\d ()-]{5,19})?$/) phone: string;
}
