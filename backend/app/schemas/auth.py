from pydantic import BaseModel, ConfigDict, EmailStr, field_validator

from app.security import validate_password_strength


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    email: str
    role: str
    company: str
    city: str | None = None
    must_change_password: bool


class TokenResponse(BaseModel):
    token: str
    user: UserOut


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str

    @field_validator("new_password")
    @classmethod
    def check_strength(cls, value: str) -> str:
        validate_password_strength(value)
        return value


class CompleteProfileRequest(BaseModel):
    name: str
    company: str
    city: str
    new_password: str

    @field_validator("name", "company", "city")
    @classmethod
    def check_trimmed_text(cls, value: str) -> str:
        trimmed = value.strip()
        if len(trimmed) < 2 or len(trimmed) > 100:
            raise ValueError("Must be between 2 and 100 characters.")
        return trimmed

    @field_validator("new_password")
    @classmethod
    def check_strength(cls, value: str) -> str:
        validate_password_strength(value)
        return value
