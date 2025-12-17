package main

import (
	"time"
)

// User represents a user in the system
type User struct {
	ID       int     `json:"id"`
	Username string  `json:"username"`
	Balance  float64 `json:"balance"`
}

// Bet represents a bet placed by a user
type Bet struct {
	ID        int       `json:"id"`
	UserID    int       `json:"user_id"`
	BetType   string    `json:"bet_type"`
	BetValue  string    `json:"bet_value"`
	Amount    float64   `json:"amount"`
	IsWinner  bool      `json:"is_winner"`
	Result    int       `json:"result"`
	CreatedAt time.Time `json:"created_at"`
}

// Transaction represents a transaction in the system
type Transaction struct {
	ID              int       `json:"id"`
	UserID          int       `json:"user_id"`
	Amount          float64   `json:"amount"`
	TransactionType string    `json:"transaction_type"`
	CreatedAt       time.Time `json:"created_at"`
}

// SpinResult represents the result of a roulette spin
type SpinResult struct {
	Number int    `json:"number"`
	Color  string `json:"color"`
}

// BetRequest represents a request to place a bet
type BetRequest struct {
	Amount   float64 `json:"amount"`
	BetType  string  `json:"type"`
	BetValue string  `json:"value"`
}

// LoginRequest represents a login request
type LoginRequest struct {
	Username string `json:"username"`
	Password string `json:"password"`
}

// RegisterRequest represents a registration request
type RegisterRequest struct {
	Username string `json:"username"`
	Password string `json:"password"`
}

