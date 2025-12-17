"""
Roulette Wheel Game - Python Flask Backend
Main application entry point
"""

import argparse
import os
from flask import Flask
from flask_cors import CORS
from db import init_db, close_db
from routes import register_routes

app = Flask(__name__, static_folder='../frontend', static_url_path='')
CORS(app)

def main():
    # Parse command line arguments
    parser = argparse.ArgumentParser(description='Roulette Wheel Game Server')
    parser.add_argument('--dbhost', default='localhost', help='Database host')
    parser.add_argument('--dbport', default='3306', help='Database port')
    parser.add_argument('--dbuser', default='root', help='Database user')
    parser.add_argument('--dbpassword', default='', help='Database password')
    parser.add_argument('--dbname', default='roulette', help='Database name')
    parser.add_argument('--port', default='8080', help='Server port')
    
    args = parser.parse_args()
    
    # Get password from environment variable if not provided
    db_password = args.dbpassword if args.dbpassword else os.getenv('DB_PASSWORD', '')
    
    # Initialize database connection
    db_config = {
        'host': args.dbhost,
        'port': int(args.dbport),
        'user': args.dbuser,
        'password': db_password,
        'database': args.dbname
    }
    
    try:
        init_db(db_config)
        print("Database connection established")
    except Exception as e:
        print(f"Failed to connect to database: {e}")
        print("Please ensure:")
        print("1. MySQL server is running")
        print("2. Database 'roulette' exists")
        print("3. Database credentials are correct")
        print("4. Run: mysql -u root -p roulette < database/schema.sql")
        exit(1)
    
    # Register routes
    register_routes(app)
    print("Routes configured")
    
    # Serve index.html at root
    @app.route('/')
    def serve_index():
        return app.send_static_file('index.html')
    
    # Cleanup on shutdown
    @app.teardown_appcontext
    def shutdown_session(exception=None):
        close_db()
    
    print(f"Server starting on port {args.port}")
    app.run(host='localhost', port=int(args.port), debug=True)

if __name__ == '__main__':
    main()
