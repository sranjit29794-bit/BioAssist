from typing import Literal
from pydantic import BaseModel


class OnboardingDocItem(BaseModel):
    label: str
    done: bool = False


class OnboardingStepOut(BaseModel):
    id: str
    order: int
    label: str
    title: str
    description: str
    status: Literal["not_started", "in_progress", "done"]
    required_docs: list[OnboardingDocItem]


class OnboardingChecklistResponse(BaseModel):
    steps: list[OnboardingStepOut]
    percent_complete: int
    progress_percent: int
    next_step: OnboardingStepOut | None = None


class OnboardingCompleteRequest(BaseModel):
    completed: bool = True


class OnboardingStepUpdateRequest(BaseModel):
    status: Literal["not_started", "in_progress", "done"] | None = None
    completed: bool | None = None
