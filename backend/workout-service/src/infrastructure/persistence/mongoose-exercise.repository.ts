import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Exercise as ExerciseDomain } from '../../domain/exercise';
import { ExerciseRepositoryPort, NewExercise } from '../../domain/ports/exercise-repository.port';
import { Exercise, ExerciseDocument } from './exercise.schema';

@Injectable()
export class MongooseExerciseRepository implements ExerciseRepositoryPort {
  constructor(@InjectModel(Exercise.name) private readonly model: Model<ExerciseDocument>) {}

  async findAll(group?: string): Promise<ExerciseDomain[]> {
    const filter = group ? { muscleGroup: group } : {};
    const docs = await this.model.find(filter).sort({ name: 1 }).lean().exec();
    return docs.map((d) => new ExerciseDomain(String(d._id), d.name, d.muscleGroup));
  }

  async seedIfEmpty(seed: NewExercise[]): Promise<void> {
    const count = await this.model.countDocuments();
    if (count === 0) await this.model.insertMany(seed);
  }
}
