import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ListExercisesUseCase } from '../../application/list-exercises.use-case';
import { Exercise } from '../../domain/exercise';

// The frontend (out of scope for this refactor) expects Mongo-style `_id`.
function toResponse(e: Exercise) {
  return { _id: e.id, name: e.name, muscleGroup: e.muscleGroup };
}

@UseGuards(AuthGuard('jwt'))
@Controller('exercises')
export class ExercisesController {
  constructor(private readonly listExercises: ListExercisesUseCase) {}

  @Get()
  async findAll(@Query('group') group?: string) {
    const exercises = await this.listExercises.execute(group);
    return exercises.map(toResponse);
  }
}
