import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  NewWorkout,
  RecentWorkoutSummary,
  Workout as WorkoutDomain,
  WorkoutAnalytics,
} from '../../domain/workout';
import { WorkoutRepositoryPort } from '../../domain/ports/workout-repository.port';
import { Workout, WorkoutDocument } from './workout.schema';

function toDomain(doc: WorkoutDocument): WorkoutDomain {
  return new WorkoutDomain(
    String(doc._id),
    doc.userId,
    doc.date,
    doc.bodyWeight,
    doc.workout,
    doc.analytics as WorkoutAnalytics | undefined,
  );
}

@Injectable()
export class MongooseWorkoutRepository implements WorkoutRepositoryPort {
  constructor(@InjectModel(Workout.name) private readonly model: Model<WorkoutDocument>) {}

  async create(workout: NewWorkout): Promise<WorkoutDomain> {
    const saved = await this.model.create(workout);
    return toDomain(saved);
  }

  async findByUser(userId: string): Promise<WorkoutDomain[]> {
    const docs = await this.model.find({ userId }).sort({ date: -1 }).exec();
    return docs.map(toDomain);
  }

  async findRecentByUser(userId: string, excludeId: string, limit: number): Promise<RecentWorkoutSummary[]> {
    return this.model
      .find({ userId, _id: { $ne: excludeId } })
      .sort({ date: -1 })
      .limit(limit)
      .select('date workout analytics.estimatedOneRepMax')
      .lean()
      .exec() as unknown as Promise<RecentWorkoutSummary[]>;
  }

  async applyAnalytics(workoutId: string, analytics: WorkoutAnalytics): Promise<void> {
    await this.model.findByIdAndUpdate(workoutId, { $set: { analytics } });
  }
}
