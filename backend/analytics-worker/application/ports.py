from abc import ABC, abstractmethod


class CoachingTipProvider(ABC):
    """
    Driven port — the application layer depends on this abstraction,
    never on a specific AI SDK. Implemented by an infrastructure adapter
    (see infrastructure/ai/gemini_coach.py).
    """

    @abstractmethod
    def generate(
        self,
        data: dict,
        one_rm_map: dict[str, float],
        plateau: dict[str, bool],
        injury_risk: bool,
    ) -> str:
        ...
