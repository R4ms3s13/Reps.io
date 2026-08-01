import { Inject, Injectable } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { WorkoutCreatedEvent, WorkoutEventPublisherPort } from '../../domain/ports/workout-event-publisher.port';

export const RABBITMQ_CLIENT = 'RABBITMQ_CLIENT';

@Injectable()
export class RabbitMqWorkoutEventPublisher implements WorkoutEventPublisherPort {
  constructor(@Inject(RABBITMQ_CLIENT) private readonly client: ClientProxy) {}

  publishWorkoutCreated(event: WorkoutCreatedEvent): void {
    this.client.emit('workout_created', event);
  }
}
