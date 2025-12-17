"""
Data models for the Roulette Wheel Game
"""

from dataclasses import dataclass
from datetime import datetime
from typing import Optional

@dataclass
class User:
    """User model"""
    id: int
    username: str
    balance: float
    
    def to_dict(self):
        return {
            'id': self.id,
            'username': self.username,
            'balance': self.balance
        }

@dataclass
class Bet:
    """Bet model"""
    id: int
    user_id: int
    bet_type: str
    bet_value: str
    amount: float
    is_winner: Optional[bool]
    result: Optional[int]
    created_at: datetime
    
    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'bet_type': self.bet_type,
            'bet_value': self.bet_value,
            'amount': self.amount,
            'is_winner': self.is_winner,
            'result': self.result,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }

@dataclass
class Transaction:
    """Transaction model"""
    id: int
    user_id: int
    amount: float
    transaction_type: str
    created_at: datetime
    
    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'amount': self.amount,
            'transaction_type': self.transaction_type,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }

@dataclass
class SpinResult:
    """Spin result model"""
    number: int
    color: str
    
    def to_dict(self):
        return {
            'number': self.number,
            'color': self.color
        }
