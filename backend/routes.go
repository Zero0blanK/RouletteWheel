package main

import (
	"log"
	"net/http"
)

// SetupRoutes configures all API routes
func SetupRoutes() {
	// CORS middleware
	corsMiddleware := func(next http.HandlerFunc) http.HandlerFunc {
		return func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Access-Control-Allow-Origin", "*")
			w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
			w.Header().Set("Access-Control-Allow-Headers", "Content-Type")

			if r.Method == "OPTIONS" {
				w.WriteHeader(http.StatusOK)
				return
			}

			next(w, r)
		}
	}

	// Auth routes
	http.HandleFunc("/register", corsMiddleware(RegisterHandler))
	http.HandleFunc("/login", corsMiddleware(LoginHandler))

	// Game routes
	http.HandleFunc("/balance", corsMiddleware(GetBalanceHandler))
	http.HandleFunc("/place-bet", corsMiddleware(PlaceBetHandler))
	http.HandleFunc("/spin-wheel", corsMiddleware(SpinWheelHandler))
	http.HandleFunc("/bets", corsMiddleware(GetBetsHandler))
	http.HandleFunc("/cash-in", corsMiddleware(CashInHandler))
	http.HandleFunc("/cash-out", corsMiddleware(CashOutHandler))

	log.Println("Routes configured")
}

