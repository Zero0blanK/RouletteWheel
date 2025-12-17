"""
Database connection module
Handles MySQL database connections
"""

import mysql.connector
from mysql.connector import Error
import logging

# Global database connection
db_connection = None

def init_db(config):
    """Initialize database connection"""
    global db_connection
    
    try:
        # Close existing connection if any
        if db_connection is not None and db_connection.is_connected():
            db_connection.close()
        
        db_connection = mysql.connector.connect(
            host=config['host'],
            port=config['port'],
            user=config['user'],
            password=config.get('password', ''),
            database=config['database'],
            autocommit=False,
            connection_timeout=60
        )
        
        if db_connection.is_connected():
            logging.info("Database connection established")
            # Test the connection
            cursor = db_connection.cursor()
            cursor.execute("SELECT 1")
            cursor.fetchone()
            cursor.close()
            return db_connection
        else:
            db_connection = None
            raise Exception("Failed to establish database connection")
    except Error as e:
        logging.error(f"Error connecting to MySQL: {e}")
        db_connection = None
        raise Exception(f"Database connection failed: {e}")

def get_db():
    """Get database connection"""
    global db_connection
    
    if db_connection is None:
        raise Exception("Database not initialized")
    
    # Check if connection is still alive and reconnect if needed
    try:
        # Ping will automatically reconnect if connection is lost
        db_connection.ping(reconnect=True, attempts=3, delay=1)
    except Exception as e:
        logging.error(f"Database connection issue: {e}")
        raise Exception("Database not initialized")
    
    return db_connection

def close_db():
    """Close database connection"""
    global db_connection
    
    if db_connection is not None and db_connection.is_connected():
        db_connection.close()
        logging.info("Database connection closed")
