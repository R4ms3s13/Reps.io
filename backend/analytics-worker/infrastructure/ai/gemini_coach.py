import logging
import os
import random
from concurrent.futures import ThreadPoolExecutor, TimeoutError as FutureTimeoutError

from dotenv import load_dotenv
from langchain.prompts import PromptTemplate
from langchain_google_genai import ChatGoogleGenerativeAI

from application.ports import CoachingTipProvider

load_dotenv()

logger = logging.getLogger(__name__)

_PROMPT = PromptTemplate.from_template(
    'Eres un coach de fuerza experto. Contexto del entrenamiento: {context}\n'
    'Da un consejo concreto, motivador y breve (máximo 2 oraciones) para la próxima sesión.'
)

# Most tips are served from this pool instead of calling Gemini — only
# AI_TIP_PROBABILITY of requests attempt a live call (see generate()).
_AI_TIP_PROBABILITY = 0.1

DEFAULT_TIPS = [
    'La consistencia le gana a la intensidad: una sesión moderada cada semana vale más que una brutal cada mes.',
    'Prioriza la técnica antes que el peso — una rep perfecta construye más fuerza a largo plazo que cinco defectuosas.',
    'Duerme al menos 7-8 horas: es cuando realmente ocurre la recuperación muscular, no en el gimnasio.',
    'Registra tus series y repeticiones cada sesión — lo que no se mide, no se puede mejorar con precisión.',
    'Calienta con series ligeras del mismo movimiento antes de ir a tus pesos de trabajo.',
    'La progresión no siempre es más peso: más reps o más control en la excéntrica también cuenta.',
    'Hidrátate bien antes de entrenar — el rendimiento cae notablemente con solo un 2% de deshidratación.',
    'No subestimes el descanso entre series pesadas: 2-3 minutos aseguran calidad en el siguiente set.',
    'Varía tus ejercicios cada pocas semanas para evitar estancamientos y mantener el estímulo fresco.',
    'La proteína post-entreno importa, pero tu ingesta total del día pesa mucho más que el timing exacto.',
]

# Gemini's underlying gRPC transport can retry a broken TLS handshake far
# longer than the client-side `timeout` kwarg honors, which would otherwise
# hang the single-threaded RabbitMQ consumer indefinitely. Bound it hard here.
_TIP_TIMEOUT_SECONDS = 15


class GeminiCoachingTipProvider(CoachingTipProvider):
    """Adapter implementing CoachingTipProvider via Google's Gemini API."""

    def __init__(self) -> None:
        self._chain = self._build_chain()
        self._executor = ThreadPoolExecutor(max_workers=4, thread_name_prefix='coaching-tip')

    def _build_chain(self):
        api_key = os.getenv('GOOGLE_API_KEY', '')
        if not api_key:
            logger.warning('GOOGLE_API_KEY no configurada — coaching tips desactivados.')
            return None
        llm = ChatGoogleGenerativeAI(model='gemini-flash-latest', google_api_key=api_key, timeout=15)
        logger.info('Gemini coaching chain inicializada.')
        return _PROMPT | llm

    def generate(
        self,
        data: dict,
        one_rm_map: dict[str, float],
        plateau: dict[str, bool],
        injury_risk: bool,
    ) -> str:
        if self._chain is None or random.random() >= _AI_TIP_PROBABILITY:
            return random.choice(DEFAULT_TIPS)

        try:
            plateaued = [ex for ex, is_p in plateau.items() if is_p]

            context_parts = [f"El usuario pesa {data.get('bodyWeight', '?')} kg."]
            exercises = ', '.join(s['exercise'] for s in data.get('workout', []))
            context_parts.append(f'Ejercicios de hoy: {exercises}.')

            if one_rm_map:
                best_ex, best_val = max(one_rm_map.items(), key=lambda x: x[1])
                context_parts.append(f'Mejor 1RM estimado: {best_ex} {best_val} kg.')

            if plateaued:
                context_parts.append(f"Estancamiento en: {', '.join(plateaued)}.")

            if injury_risk:
                context_parts.append('Volumen subió más del 10 % — riesgo de sobreentrenamiento.')

            future = self._executor.submit(self._chain.invoke, {'context': ' '.join(context_parts)})
            response = future.result(timeout=_TIP_TIMEOUT_SECONDS)
            return response.content

        except FutureTimeoutError:
            logger.warning(f'Coaching tip fallido: timeout tras {_TIP_TIMEOUT_SECONDS}s')
            return random.choice(DEFAULT_TIPS)

        except Exception as e:
            logger.warning(f'Coaching tip fallido: {e}')
            return random.choice(DEFAULT_TIPS)
