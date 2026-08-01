import { Controller, Logger } from '@nestjs/common';
import { Ctx, EventPattern, Payload, RmqContext } from '@nestjs/microservices';
import { ApplyAnalyticsResultUseCase } from '../../application/apply-analytics-result.use-case';
import { AnalyticsResultDto } from '../../application/dto/analytics-result.dto';

/** Driving adapter — translates an inbound RabbitMQ event into a use-case call. */
@Controller()
export class AnalyticsResultConsumer {
  private readonly logger = new Logger(AnalyticsResultConsumer.name);

  constructor(private readonly applyAnalyticsResult: ApplyAnalyticsResultUseCase) {}

  @EventPattern('analytics_completed')
  async handle(@Payload() result: AnalyticsResultDto, @Ctx() context: RmqContext): Promise<void> {
    const channel = context.getChannelRef();
    const message = context.getMessage();

    try {
      await this.applyAnalyticsResult.execute(result);
      this.logger.log(`Analytics saved for workout ${result.workoutId}`);
      channel.ack(message);
    } catch (err) {
      this.logger.error(`Failed to save analytics for ${result.workoutId}`, err);
      channel.nack(message, false, true);
    }
  }
}
