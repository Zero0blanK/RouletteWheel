package main

import (
	"database/sql"
	"log"
	"math/rand"
	"net/http"
	"strconv"
	"time"

	"roulette-game/utils"

	"golang.org/x/crypto/bcrypt"
)

// spinWheel generates a random number and color
func spinWheel() (int, string) {
	rand.Seed(time.Now().UnixNano())
	winningNumber := rand.Intn(36) + 1 // Random number between 1 and 36
	color := getColor(winningNumber)    // Red or Black based on the number
	return winningNumber, color
}

// getColor determines the color based on the number
func getColor(number int) string {
	redNumbers := []int{1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36}
	for _, n := range redNumbers {
		if n == number {
			return "red"
		}
	}
	return "black"
}

// calculatePayoutAmount calculates the payout based on bet type and result
func calculatePayoutAmount(betType, betValue string, winningNumber int, betAmount float64) float64 {
	winningColor := getColor(winningNumber)
	isOdd := winningNumber%2 != 0

	if betType == "color" {
		if betValue == winningColor {
			return betAmount * 2 // Double payout for correct color
		}
	} else if betType == "number" {
		betNumber, err := strconv.Atoi(betValue)
		if err == nil && betNumber == winningNumber {
			return betAmount * 36 // 36x payout for correct number
		}
	} else if betType == "oddEven" {
		if (betValue == "odd" && isOdd) || (betValue == "even" && !isOdd) {
			return betAmount * 2 // Double payout for correct odd/even
		}
	}
	return 0
}

// RegisterHandler handles user registration
func RegisterHandler(w http.ResponseWriter, r *http.Request) {
	var req RegisterRequest
	if !utils.ValidateMethod(w, r, http.MethodPost) || !utils.DecodeJSON(w, r, &req) {
		return
	}

	// Hash password
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		utils.WriteError(w, "Error hashing password", http.StatusInternalServerError)
		return
	}

	// Insert user into database
	result, err := db.Exec(
		"INSERT INTO users (username, password_hash, balance) VALUES (?, ?, ?)",
		req.Username, string(hashedPassword), 100.00,
	)

	if err != nil {
		utils.WriteError(w, "Username already exists", http.StatusConflict)
		return
	}

	userID64, err := result.LastInsertId()
	if err != nil {
		utils.WriteError(w, "Database error", http.StatusInternalServerError)
		return
	}

	utils.WriteJSON(w, map[string]interface{}{
			"message": "User registered successfully",
			"user_id": int(userID64),
	}, http.StatusOK)
}

// LoginHandler handles user login
func LoginHandler(w http.ResponseWriter, r *http.Request) {
	var req LoginRequest
	if !utils.ValidateMethod(w, r, http.MethodPost) || !utils.DecodeJSON(w, r, &req) {
		return
	}

	var user User
	var passwordHash string
	err := db.QueryRow(
		"SELECT id, username, balance, password_hash FROM users WHERE username = ?",
		req.Username,
	).Scan(&user.ID, &user.Username, &user.Balance, &passwordHash)

	if err == sql.ErrNoRows {
		utils.WriteError(w, "Invalid credentials", http.StatusUnauthorized)
		return
	} else if err != nil {
		utils.WriteError(w, "Database error", http.StatusInternalServerError)
		return
	}

	// Check password
	if err := bcrypt.CompareHashAndPassword([]byte(passwordHash), []byte(req.Password)); err != nil {
		utils.WriteError(w, "Invalid credentials", http.StatusUnauthorized)
		return
	}

	utils.WriteJSON(w, user, http.StatusOK)
}

// GetBalanceHandler returns the current user's balance
func GetBalanceHandler(w http.ResponseWriter, r *http.Request) {
	userID, ok := utils.GetUserID(w, r)
	if !ok {
		return
	}

	var balance float64
	err := db.QueryRow("SELECT balance FROM users WHERE id = ?", userID).Scan(&balance)
	if err != nil {
		utils.WriteError(w, "User not found", http.StatusNotFound)
		return
	}

	utils.WriteJSON(w, map[string]float64{"balance": balance}, http.StatusOK)
}

// PlaceBetHandler handles placing a bet
func PlaceBetHandler(w http.ResponseWriter, r *http.Request) {
	if !utils.ValidateMethod(w, r, http.MethodPost) {
		return
	}

	userID, ok := utils.GetUserID(w, r)
	if !ok {
		return
	}

	var req BetRequest
	if !utils.DecodeJSON(w, r, &req) {
			return
	}

	// Validate bet amount
	if req.Amount <= 0 {
		utils.WriteError(w, "Bet amount must be positive", http.StatusBadRequest)
		return
	}

	// Start transaction
	tx, err := db.Begin()
	if err != nil {
		utils.WriteError(w, "Database error", http.StatusInternalServerError)
		return
	}
	defer tx.Rollback()

	// Check user balance
	var balance float64
	err = tx.QueryRow("SELECT balance FROM users WHERE id = ? FOR UPDATE", userID).Scan(&balance)
	if err != nil {
		utils.WriteError(w, "User not found", http.StatusNotFound)
		return
	}

	if balance < req.Amount {
		utils.WriteError(w, "Insufficient balance", http.StatusBadRequest)
		return
	}

	// Deduct the bet amount from user's balance
	_, err = tx.Exec("UPDATE users SET balance = balance - ? WHERE id = ?", req.Amount, userID)
	if err != nil {
		utils.WriteError(w, "Database error", http.StatusInternalServerError)
		return
	}

	// Record the bet
	result, err := tx.Exec(
		"INSERT INTO bets (user_id, bet_type, bet_value, amount) VALUES (?, ?, ?, ?)",
		userID, req.BetType, req.BetValue, req.Amount,
	)

	if err != nil {
		utils.WriteError(w, "Database error", http.StatusInternalServerError)
		return
	}

	betID64, err := result.LastInsertId()
	if err != nil {
		utils.WriteError(w, "Database error", http.StatusInternalServerError)
		return
	}

	// Record transaction
	_, err = tx.Exec(
		"INSERT INTO transactions (user_id, amount, transaction_type) VALUES (?, ?, ?)",
		userID, -req.Amount, "bet",
	)
	if err != nil {
		utils.WriteError(w, "Database error", http.StatusInternalServerError)
		return
	}

	// Commit transaction
	if err = tx.Commit(); err != nil {
		utils.WriteError(w, "Database error", http.StatusInternalServerError)
		return
	}

	utils.WriteJSON(w, map[string]interface{}{
			"message": "Bet placed successfully",
			"bet_id":  int(betID64),
	}, http.StatusOK)
}

// SpinWheelHandler handles spinning the roulette wheel
func SpinWheelHandler(w http.ResponseWriter, r *http.Request) {
	if !utils.ValidateMethod(w, r, http.MethodPost) {	
		return
	}
	userID, ok := utils.GetUserID(w, r)
	if !ok {
		return
	}
	// Spin the wheel
	winningNumber, winningColor := spinWheel()

	// Get all pending bets for this user
	rows, err := db.Query(
		"SELECT id, bet_type, bet_value, amount FROM bets WHERE user_id = ? AND is_winner IS NULL ORDER BY id ASC",
		userID,
	)
	if err != nil {
		utils.WriteError(w, "Database error", http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	// Start transaction for processing bets
	tx, err := db.Begin()
	if err != nil {
		utils.WriteError(w, "Database error", http.StatusInternalServerError)
		return
	}
	defer tx.Rollback()

	var totalPayout float64
	var processedBets []map[string]interface{}

	for rows.Next() {
		var betID int
		var betType, betValue string
		var betAmount float64

		err = rows.Scan(&betID, &betType, &betValue, &betAmount)
		if err != nil {
			utils.WriteError(w, "Database error", http.StatusInternalServerError)
			return
		}
		// Calculate payout
		payout := calculatePayoutAmount(betType, betValue, winningNumber, betAmount)
		isWinner := payout > 0

		// Update bet
		_, err = tx.Exec(
			"UPDATE bets SET is_winner = ?, result = ? WHERE id = ?",
			isWinner, winningNumber, betID,
		)
		if err != nil {
			utils.WriteError(w, "Database error", http.StatusInternalServerError)
			return
		}
		// If winner, add payout to balance
		if isWinner {
			totalPayout += payout
			_, err = tx.Exec(
				"UPDATE users SET balance = balance + ? WHERE id = ?",
				payout, userID,
			)
			if err != nil {
				utils.WriteError(w, "Database error", http.StatusInternalServerError)
				return
			}
			// Record winning transaction
			_, err = tx.Exec(
				"INSERT INTO transactions (user_id, amount, transaction_type) VALUES (?, ?, ?)",
				userID, payout, "win",
			)
			if err != nil {
				utils.WriteError(w, "Database error", http.StatusInternalServerError)
				return
			}
		}
		processedBets = append(processedBets, map[string]interface{}{
			"bet_id":    betID,
			"bet_type":  betType,
			"bet_value": betValue,
			"amount":    betAmount,
			"payout":    payout,
			"is_winner": isWinner,
		})
	}

	// Commit transaction
	if err = tx.Commit(); err != nil {
		utils.WriteError(w, "Database error", http.StatusInternalServerError)
		return
	}
	// Return result
	result := SpinResult{
		Number: winningNumber,
		Color:  winningColor,
	}

	utils.WriteJSON(w, map[string]interface{}{
			"result":         result,
			"payout":         totalPayout,
			"is_winner":      totalPayout > 0,
			"processed_bets": processedBets,
	}, http.StatusOK)
}

// GetBetsHandler returns the user's bet history
func GetBetsHandler(w http.ResponseWriter, r *http.Request) {
	userID, ok := utils.GetUserID(w, r)
	if !ok {
		return
	}

	rows, err := db.Query(
		"SELECT id, bet_type, bet_value, amount, is_winner, result, created_at FROM bets WHERE user_id = ? ORDER BY created_at DESC LIMIT 10",
		userID,
	)
	if err != nil {
		utils.WriteError(w, "Database error", http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	var bets []Bet
	for rows.Next() {
		var bet Bet
		err := rows.Scan(&bet.ID, &bet.BetType, &bet.BetValue, &bet.Amount, &bet.IsWinner, &bet.Result, &bet.CreatedAt)
		if err != nil {
			log.Println("Error scanning bet:", err)
			continue
		}
		bets = append(bets, bet)
	}

	utils.WriteJSON(w, bets, http.StatusOK)
}

// CashInRequest represents a cash in request
type CashInRequest struct {
	Amount float64 `json:"amount"`
}

// CashInHandler handles adding funds to user account
func CashInHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	
	if !utils.ValidateMethod(w, r, http.MethodPost) {
		return
	}

	userID, ok := utils.GetUserID(w, r)
	if !ok {
		return
	}

	var req CashInRequest
	if !utils.DecodeJSON(w, r, &req) {
		return
	}

	// Validate amount
	if req.Amount <= 0 {
		utils.WriteError(w, "Amount must be positive", http.StatusBadRequest)
		return
	}

	if req.Amount > 10000 {
		utils.WriteError(w, "Maximum cash in amount is $10,000", http.StatusBadRequest)
		return
	}

	// Start transaction
	tx, err := db.Begin()
	if err != nil {
		utils.WriteError(w, "Database error", http.StatusInternalServerError)
		return
	}
	defer tx.Rollback()

	// Check if user exists
	var count int
	err = tx.QueryRow("SELECT COUNT(*) FROM users WHERE id = ?", userID).Scan(&count)
	if err != nil || count == 0 {
		utils.WriteError(w, "User not found", http.StatusNotFound)
		return
	}

	// Add amount to user's balance
	_, err = tx.Exec("UPDATE users SET balance = balance + ? WHERE id = ?", req.Amount, userID)
	if err != nil {
		utils.WriteError(w, "Database error", http.StatusInternalServerError)
		return
	}

	// Record transaction
	_, err = tx.Exec(
		"INSERT INTO transactions (user_id, amount, transaction_type) VALUES (?, ?, ?)",
		userID, req.Amount, "deposit",
	)
	if err != nil {
		utils.WriteError(w, "Database error", http.StatusInternalServerError)
		return
	}

	// Get updated balance
	var newBalance float64
	err = tx.QueryRow("SELECT balance FROM users WHERE id = ?", userID).Scan(&newBalance)
	if err != nil {
		utils.WriteError(w, "Database error", http.StatusInternalServerError)
		return
	}

	// Commit transaction
	if err = tx.Commit(); err != nil {
		utils.WriteError(w, "Database error", http.StatusInternalServerError)
		return
	}

	utils.WriteJSON(w, map[string]interface{}{
		"message": "Funds added successfully",
		"balance": newBalance,
	}, http.StatusOK)
}

// CashOutRequest represents a cash out request
type CashOutRequest struct {
	Amount float64 `json:"amount"`
}

// CashOutHandler handles withdrawing funds from user account
func CashOutHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")

	if !utils.ValidateMethod(w, r, http.MethodPost) {
		return
	}
	userID, ok := utils.GetUserID(w, r)
	if !ok {
		return
	}

	var req CashOutRequest
	if !utils.DecodeJSON(w, r, &req) {
		return
	}
	// Validate amount
	if req.Amount <= 0 {
		utils.WriteError(w, "Amount must be positive", http.StatusBadRequest)
		return
	}
	// Start transaction
	tx, err := db.Begin()
	if err != nil {
		utils.WriteError(w, "Database error", http.StatusInternalServerError)
		return
	}
	defer tx.Rollback()

	// Check user balance
	var balance float64
	err = tx.QueryRow("SELECT balance FROM users WHERE id = ? FOR UPDATE", userID).Scan(&balance)
	if err != nil {
		utils.WriteError(w, "User not found", http.StatusNotFound)
		return
	}
	if balance < req.Amount {
		utils.WriteError(w, "Insufficient balance", http.StatusBadRequest)
		return
	}
	// Deduct amount from user's balance
	_, err = tx.Exec("UPDATE users SET balance = balance - ? WHERE id = ?", req.Amount, userID)
	if err != nil {
		utils.WriteError(w, "Database error", http.StatusInternalServerError)
		return
	}
	// Record transaction
	_, err = tx.Exec(
		"INSERT INTO transactions (user_id, amount, transaction_type) VALUES (?, ?, ?)",
		userID, -req.Amount, "withdrawal",
	)
	if err != nil {
		utils.WriteError(w, "Database error", http.StatusInternalServerError)
		return
	}
	// Get updated balance
	var newBalance float64
	err = tx.QueryRow("SELECT balance FROM users WHERE id = ?", userID).Scan(&newBalance)
	if err != nil {
		utils.WriteError(w, "Database error", http.StatusInternalServerError)
		return
	}
	// Commit transaction
	if err = tx.Commit(); err != nil {
		utils.WriteError(w, "Database error", http.StatusInternalServerError)
		return
	}
	utils.WriteJSON(w, map[string]interface{}{
		"message": "Funds withdrawn successfully",
		"balance": newBalance,
	}, http.StatusOK)
}