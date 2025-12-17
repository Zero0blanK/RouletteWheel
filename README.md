# Roulette Wheel Game

A full-stack roulette wheel game built with **Golang** backend and **HTML/JavaScript** frontend. Features user authentication, transaction management, and real-time game mechanics.

## Features

- 🎰 **Roulette Wheel Simulation**: Spin the wheel and get random numbers (1-36) with colors (Red/Black)
- 💰 **Betting System**: Place bets on colors, numbers, or odd/even
- 👤 **User Authentication**: Register and login with secure password hashing
- 💳 **Balance Management**: Track user balance with automatic updates
- 📊 **Transaction History**: View all bets and transactions
- 🎯 **Real-time Results**: Instant feedback on wins and losses

## Project Structure

```
roulette-game/
├── backend/
│   ├── main.go          # Main server entry point
│   ├── handlers.go      # HTTP request handlers
│   ├── models.go        # Data models
│   ├── db.go            # Database connection
│   ├── routes.go        # Route configuration
│   └── go.mod           # Go dependencies
├── frontend/
│   ├── index.html       # Main game page
│   ├── style.css        # Styling
│   └── script.js        # JavaScript for game interactions
├── database/
│   └── schema.sql       # Database schema
└── README.md
```

## Prerequisites

- **Go** 1.21 or higher
- **MySQL** 8.0+ or **MariaDB** 10.3+
- A modern web browser

## Setup Instructions

### 1. Database Setup

#### MySQL

1. Install MySQL if not already installed
2. Create a new database:

```bash
mysql -u root -p
```

Then in MySQL:
```sql
CREATE DATABASE roulette;
EXIT;
```

3. Run the schema:

```bash
mysql -u root -p roulette < database/schema.sql
```

Or using MySQL Workbench, open and execute `database/schema.sql`.

**For detailed MySQL setup instructions, see [MYSQL_SETUP.md](MYSQL_SETUP.md)**

### 2. Backend Setup

1. Navigate to the backend directory:

```bash
cd backend
```

2. Install Go dependencies:

```bash
go mod download
```

Or use `go mod tidy` to automatically download dependencies.

3. Run the server:

```bash
go run . -dbpassword=your_mysql_password
```

Or with custom parameters:

```bash
go run . -dbhost=localhost -dbport=3306 -dbuser=root -dbpassword=yourpassword -dbname=roulette -port=8080
```

You can also set the database password via environment variable:

```bash
# Windows PowerShell
$env:DB_PASSWORD="yourpassword"
go run .

# Linux/macOS
export DB_PASSWORD=yourpassword
go run .
```

The server will start on `http://localhost:8080` by default.

**Default MySQL connection settings:**
- Host: `localhost`
- Port: `3306`
- User: `root`
- Database: `roulette`

### 3. Frontend Setup

The frontend is served automatically by the backend server. Simply open your browser and navigate to:

```
http://localhost:8080
```

## API Endpoints

### Authentication

- `POST /register` - Register a new user
  ```json
  {
    "username": "player1",
    "password": "password123"
  }
  ```

- `POST /login` - Login user
  ```json
  {
    "username": "player1",
    "password": "password123"
  }
  ```

### Game

- `GET /balance?user_id={id}` - Get user balance
- `POST /place-bet?user_id={id}` - Place a bet
  ```json
  {
    "amount": 10.00,
    "type": "color",
    "value": "red"
  }
  ```
- `POST /spin-wheel?user_id={id}` - Spin the roulette wheel
- `GET /bets?user_id={id}` - Get bet history

## Bet Types

1. **Color**: Bet on Red or Black
   - Payout: 2x (double your bet)

2. **Number**: Bet on a specific number (1-36)
   - Payout: 36x (36 times your bet)

3. **Odd/Even**: Bet on whether the number is odd or even
   - Payout: 2x (double your bet)

## Game Flow

1. **Register/Login**: Create an account or login with existing credentials
2. **Place Bet**: Choose bet type, value, and amount
3. **Spin Wheel**: Click the spin button to get a random result
4. **View Results**: See if you won and check your updated balance
5. **View History**: Check your recent bets and their outcomes

## Database Schema

### Users Table
- `id`: Primary key
- `username`: Unique username
- `password_hash`: Bcrypt hashed password
- `balance`: Current account balance (default: $100.00)

### Bets Table
- `id`: Primary key
- `user_id`: Foreign key to users
- `bet_type`: Type of bet (color, number, oddEven)
- `bet_value`: The value bet on
- `amount`: Bet amount
- `is_winner`: Whether the bet won
- `result`: Winning number
- `created_at`: Timestamp

### Transactions Table
- `id`: Primary key
- `user_id`: Foreign key to users
- `amount`: Transaction amount (negative for bets, positive for wins)
- `transaction_type`: Type (bet, win, withdrawal)
- `created_at`: Timestamp

## Security Features

- Password hashing using bcrypt
- SQL injection prevention with parameterized queries
- Transaction management for atomic operations
- Balance validation before placing bets

## Development

### Running in Development Mode

```bash
# Terminal 1: Start backend
cd backend
go run .

# Terminal 2: Open browser
# Navigate to http://localhost:8080
```

### Building for Production

```bash
cd backend
go build -o roulette-server .
./roulette-server
```

## Troubleshooting

### Database Connection Issues

- Ensure MySQL is running:
  - Windows: Check Services app or run `net start MySQL80`
  - Linux: `sudo systemctl status mysql`
  - macOS: `brew services list`
- Check database credentials
- Verify database exists: `mysql -u root -p -e "SHOW DATABASES LIKE 'roulette';"`
- Make sure you've run the schema: `mysql -u root -p roulette < database/schema.sql`

### CORS Issues

- The backend includes CORS headers for development
- For production, update `routes.go` to restrict origins

### Port Already in Use

- Change the port: `go run . -port=8081`
- Update frontend API_BASE in `script.js`

## License

This project is for educational purposes.

## Future Enhancements

- [ ] JWT token authentication
- [ ] WebSocket for real-time updates
- [ ] Admin dashboard
- [ ] More bet types (ranges, columns, etc.)
- [ ] Game statistics and analytics
- [ ] Multiplayer support

