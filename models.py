from datetime import date
from typing import Optional
from pydantic import BaseModel, Field
import uuid


class Expense(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4())[:8])
    date: date
    amount: float
    category: str
    description: Optional[str] = None


class Budget(BaseModel):
    """Monthly budget configuration."""
    month: str  # "YYYY-MM" format
    amount: float  # Monthly budget limit in INR
