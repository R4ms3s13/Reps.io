import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type ExerciseDocument = HydratedDocument<Exercise>;

@Schema({ collection: 'exercises', versionKey: false })
export class Exercise {
  @Prop({ required: true }) name: string;
  @Prop({ required: true }) muscleGroup: string;
}

export const ExerciseSchema = SchemaFactory.createForClass(Exercise);
