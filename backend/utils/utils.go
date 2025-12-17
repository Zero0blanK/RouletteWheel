package utils

import (
		"encoding/json"
		"net/http"
		"strconv"
)

type ErrorResponse struct {
    Error string `json:"error"`
}

// writeError writes a JSON error response
func WriteError(w http.ResponseWriter, message string, statusCode int) {
    w.Header().Set("Content-Type", "application/json")
    w.WriteHeader(statusCode)
    json.NewEncoder(w).Encode(ErrorResponse{Error: message})
}

// writeJSON writes a JSON success response
func WriteJSON(w http.ResponseWriter, data interface{}, statusCode int) {
    w.Header().Set("Content-Type", "application/json")
    w.WriteHeader(statusCode)
    json.NewEncoder(w).Encode(data)
}

// validateMethod checks if the HTTP method is allowed
func ValidateMethod(w http.ResponseWriter, r *http.Request, method string) bool {
    if r.Method != method {
        WriteError(w, "Method not allowed", http.StatusMethodNotAllowed)
        return false
    }
    return true
}

// getUserID extracts and validates user_id from query parameters
func GetUserID(w http.ResponseWriter, r *http.Request) (int, bool) {
    userIDStr := r.URL.Query().Get("user_id")
    if userIDStr == "" {
       	WriteError(w, "user_id required", http.StatusBadRequest)
        return 0, false
    }

    userID, err := strconv.Atoi(userIDStr)
    if err != nil {
        WriteError(w, "Invalid user_id", http.StatusBadRequest)
        return 0, false
    }

    return userID, true
}

// decodeJSON decodes JSON request body
func DecodeJSON(w http.ResponseWriter, r *http.Request, v interface{}) bool {
    if err := json.NewDecoder(r.Body).Decode(v); err != nil {
        WriteError(w, "Invalid request body", http.StatusBadRequest)
        return false
    }
    return true
}