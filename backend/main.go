package main

import (
	"flag"
	"log"
	"net/http"
	"os"
)

func main() {
	// Database connection string
	dbHost := flag.String("dbhost", "localhost", "Database host")
	dbPort := flag.String("dbport", "3306", "Database port")
	dbUser := flag.String("dbuser", "root", "Database user")
	dbPassword := flag.String("dbpassword", "", "Database password")
	dbName := flag.String("dbname", "roulette", "Database name")
	port := flag.String("port", "8080", "Server port")
	flag.Parse()

	// Construct data source name for MySQL
	// If password is empty, try to get from environment variable
	password := *dbPassword
	if password == "" {
		password = os.Getenv("DB_PASSWORD")
	}

	// MySQL connection string format: user:password@tcp(host:port)/dbname
	dataSourceName := *dbUser + ":" + password + "@tcp(" + *dbHost + ":" + *dbPort + ")/" + *dbName + "?parseTime=true"

	// Initialize database
	if err := InitDB(dataSourceName); err != nil {
		log.Fatal("Failed to connect to database:", err)
	}
	defer CloseDB()

	// Setup routes
	SetupRoutes()

	// Serve frontend files
	fs := http.FileServer(http.Dir("../frontend"))
	http.Handle("/", fs)

	log.Printf("Server starting on port %s", *port)
	log.Fatal(http.ListenAndServe(":"+*port, nil))
}

