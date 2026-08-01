import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type WorkoutDocument = HydratedDocument<Workout>;

export class WorkoutSet {
  exercise: string;
  sets: number;
  reps: number;
  weight: number;
}

export class WorkoutAnalytics {
  estimatedOneRepMax: Record<string, number>;
  weeklyVolumeChange: number;
  wilksScore: number | null;
  plateauDetected: Record<string, boolean>;
  injuryRiskFlag: boolean;
  pushPullRatio: number | null;
  progressionRecommendations: Record<string, string>;
  achievedMilestones: string[];
  coachingTip: string;
}

@Schema({ timestamps: true })
export class Workout {
  @Prop({ required: true }) userId: string;
  @Prop({ required: true }) date: string;
  @Prop({ required: true }) bodyWeight: number;
  @Prop({ type: Array, required: true }) workout: WorkoutSet[];
  @Prop({ type: Object }) analytics?: WorkoutAnalytics;
}

export const WorkoutSchema = SchemaFactory.createForClass(Workout);
