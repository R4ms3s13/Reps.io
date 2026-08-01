import json
import logging
import os
import time

import pika
from dotenv import load_dotenv

from application.analytics_service import process_workout
from infrastructure.ai.gemini_coach import GeminiCoachingTipProvider

load_dotenv()
logging.basicConfig(level=logging.INFO, format='%(asctime)s %(levelname)s %(message)s')
logger = logging.getLogger(__name__)

RABBITMQ_URL = os.getenv('RABBITMQ_URL', 'amqp://guest:guest@localhost:5672')
IN_QUEUE  = 'workout_created_queue'
OUT_QUEUE = 'analytics_completed_queue'

# One shared adapter instance — building the Gemini chain has startup cost
# and the underlying client is safe to reuse across messages.
_coaching_tip_provider = GeminiCoachingTipProvider()


def _callback(ch, method, properties, body):
    workout_id = '?'
    try:
        raw        = json.loads(body)
        # NestJS ClientProxy wraps emissions as {"pattern": "...", "data": {...}}
        data       = raw.get('data', raw)
        workout_id = data.get('workoutId', '?')
        logger.info(f'Processing workout {workout_id} for user {data.get("userId")}')

        result = process_workout(data, _coaching_tip_provider)

        # NestJS RabbitMQ transport expects {"pattern": "...", "data": {...}}
        ch.basic_publish(
            exchange='',
            routing_key=OUT_QUEUE,
            body=json.dumps({'pattern': 'analytics_completed', 'data': result}),
            properties=pika.BasicProperties(delivery_mode=2),
        )
        ch.basic_ack(delivery_tag=method.delivery_tag)
        logger.info(f'Analytics published for workout {workout_id}')

    except Exception as e:
        logger.error(f'Error processing workout {workout_id}: {e}')
        ch.basic_nack(delivery_tag=method.delivery_tag, requeue=False)


def start_consuming() -> None:
    retry_delay = 5
    while True:
        try:
            params     = pika.URLParameters(RABBITMQ_URL)
            connection = pika.BlockingConnection(params)
            channel    = connection.channel()

            channel.queue_declare(queue=IN_QUEUE,  durable=True)
            channel.queue_declare(queue=OUT_QUEUE, durable=True)
            channel.basic_qos(prefetch_count=1)
            channel.basic_consume(queue=IN_QUEUE, on_message_callback=_callback)

            logger.info(f'Worker ready — listening on [{IN_QUEUE}]')
            retry_delay = 5  # reset on successful connection
            channel.start_consuming()  # blocks; exits when connection drops

        except pika.exceptions.AMQPConnectionError as e:
            logger.error(f'RabbitMQ unavailable: {e}. Retrying in {retry_delay}s…')
            time.sleep(retry_delay)
            retry_delay = min(retry_delay * 2, 60)

        except Exception as e:
            logger.error(f'Unexpected consumer error: {e}. Retrying in {retry_delay}s…')
            time.sleep(retry_delay)
            retry_delay = min(retry_delay * 2, 60)
