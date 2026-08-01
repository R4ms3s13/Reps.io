import { Body, Controller, ForbiddenException, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Request } from 'express';
import { CreateWorkoutUseCase } from '../../application/create-workout.use-case';
import { GetUserWorkoutsUseCase } from '../../application/get-user-workouts.use-case';
import { CreateWorkoutDto } from '../../application/dto/create-workout.dto';
import { Workout } from '../../domain/workout';

type AuthedRequest = Request & { user: { userId: string } };

// The frontend (out of scope for this refactor) expects Mongo-style `_id`,
// so the HTTP adapter maps the domain's `id` back to that shape at the edge.
function toResponse(w: Workout) {
  const { id, ...rest } = w;
  return { _id: id, ...rest };
}

@UseGuards(AuthGuard('jwt'))
@Controller('workouts')
export class WorkoutsController {
  constructor(
    private readonly createWorkout: CreateWorkoutUseCase,
    private readonly getUserWorkouts: GetUserWorkoutsUseCase,
  ) {}

  @Post()
  async create(@Body() dto: CreateWorkoutDto, @Req() req: AuthedRequest) {
    if (dto.userId !== req.user.userId) {
      throw new ForbiddenException('No puedes registrar entrenamientos para otro usuario');
    }
    const workout = await this.createWorkout.execute(dto);
    return toResponse(workout);
  }

  @Get(':userId')
  async findByUser(@Param('userId') userId: string, @Req() req: AuthedRequest) {
    if (userId !== req.user.userId) {
      throw new ForbiddenException('No puedes ver entrenamientos de otro usuario');
    }
    const workouts = await this.getUserWorkouts.execute(userId);
    return workouts.map(toResponse);
  }
}
