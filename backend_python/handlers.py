"""
Request handlers for the Roulette Wheel Game
Contains all business logic for game operations
"""

import random
import hashlib
from flask import request, jsonify
from db import get_db
from models import User, Bet, SpinResult
from mysql.connector import Error
import traceback

def hash_password(password):
  """Hash a password using SHA-256"""
  return hashlib.sha256(password.encode('utf-8')).hexdigest()

def verify_password(password, hashed):
  """Verify a password against a hash"""
  return hashlib.sha256(password.encode('utf-8')).hexdigest() == hashed

def spin_wheel():
  """Generate a random number and color for roulette"""
  winning_number = random.randint(0, 36)
  color = get_color(winning_number)
  return winning_number, color

def get_color(number):
  """Determine the color based on the number"""
  if number == 0:
      return "green"
  red_numbers = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]
  return "red" if number in red_numbers else "black"

def calculate_payout_amount(bet_type, bet_value, winning_number, bet_amount):
  winning_color = get_color(winning_number)
  is_odd = winning_number % 2 != 0

  if bet_type == "color":
    if bet_value == winning_color:
      return bet_amount * 2 # Double payout for correct color
  elif bet_type == "number":
    try:
      bet_number = int(bet_value)
      if bet_number == winning_number:
        return bet_amount * 36 # 36x payout for correct number
    except ValueError:
      pass
  elif bet_type == "oddEven":
    if (bet_value == "odd" and is_odd) or (bet_value == "even" and not is_odd):
      return bet_amount * 2 # Double payout for correct odd/even

  return 0

# API Handlers

def register_handler():
  """Handle user registration"""
  if request.method != 'POST':
      return jsonify({'error': 'Method not allowed'}), 405
  
  data = request.get_json()
  username = data.get('username')
  password = data.get('password')
  
  if not username or not password:
      return jsonify({'error': 'Username and password required'}), 400
  
  # Hash password
  hashed_password = hash_password(password)
  
  try:
      db = get_db()
      cursor = db.cursor()
      
      # Insert user into database
      cursor.execute(
          "INSERT INTO users (username, password_hash, balance) VALUES (%s, %s, %s)",
          (username, hashed_password, 100.00)
      )
      db.commit()
      
      user_id = cursor.lastrowid
      cursor.close()
      
      return jsonify({
          'message': 'User registered successfully',
          'user_id': user_id
      }), 201
      
  except Error as e:
      if 'Duplicate entry' in str(e):
          return jsonify({'error': 'Username already exists'}), 409
      return jsonify({'error': 'Database error'}), 500

def login_handler():
  """Handle user login"""
  if request.method != 'POST':
      return jsonify({'error': 'Method not allowed'}), 405
  
  data = request.get_json()
  username = data.get('username')
  password = data.get('password')
  
  if not username or not password:
      return jsonify({'error': 'Username and password required'}), 400
  
  try:
      db = get_db()
      cursor = db.cursor(dictionary=True)
      
      cursor.execute(
          "SELECT id, username, balance, password_hash FROM users WHERE username = %s",
          (username,)
      )
      user_data = cursor.fetchone()
      cursor.close()
      
      if not user_data:
          return jsonify({'error': 'Invalid credentials'}), 401
      
      # Check password
      if not verify_password(password, user_data['password_hash']):
          return jsonify({'error': 'Invalid credentials'}), 401
      
      user = User(
          id=user_data['id'],
          username=user_data['username'],
          balance=float(user_data['balance'])
      )
      
      return jsonify(user.to_dict()), 200
      
  except Error as e:
      return jsonify({'error': 'Database error'}), 500

def get_balance_handler():
  """Get user balance"""
  user_id = request.args.get('user_id')
  
  if not user_id:
      return jsonify({'error': 'user_id required'}), 400
  
  try:
      user_id = int(user_id)
  except ValueError:
      return jsonify({'error': 'Invalid user_id'}), 400
  
  try:
      db = get_db()
      cursor = db.cursor()
      
      cursor.execute("SELECT balance FROM users WHERE id = %s", (user_id,))
      result = cursor.fetchone()
      cursor.close()
      
      if not result:
          return jsonify({'error': 'User not found'}), 404
      
      return jsonify({'balance': float(result[0])}), 200
      
  except Error as e:
      return jsonify({'error': 'Database error'}), 500

def place_bet_handler():
  """Handle placing a bet"""
  if request.method != 'POST':
      return jsonify({'error': 'Method not allowed'}), 405
  
  user_id = request.args.get('user_id')
  if not user_id:
      return jsonify({'error': 'user_id required'}), 400
  
  try:
      user_id = int(user_id)
  except ValueError:
      return jsonify({'error': 'Invalid user_id'}), 400
  
  data = request.get_json()
  amount = data.get('amount')
  bet_type = data.get('type')
  bet_value = data.get('value')
  
  if not amount or not bet_type or not bet_value:
      return jsonify({'error': 'Amount, type, and value required'}), 400
  
  try:
      amount = float(amount)
  except ValueError:
      return jsonify({'error': 'Invalid amount'}), 400
  
  if amount <= 0:
      return jsonify({'error': 'Bet amount must be positive'}), 400
  
  try:
      db = get_db()
      cursor = db.cursor()

      # Check user balance
      cursor.execute("SELECT balance FROM users WHERE id = %s FOR UPDATE", (user_id,))
      result = cursor.fetchone()
      
      if not result:
          db.rollback()
          cursor.close()
          return jsonify({'error': 'User not found'}), 404
      
      balance = float(result[0])
      
      if balance < amount:
          db.rollback()
          cursor.close()
          return jsonify({'error': 'Insufficient balance'}), 400
      
      # Deduct bet amount from balance
      cursor.execute(
          "UPDATE users SET balance = balance - %s WHERE id = %s",
          (amount, user_id)
      )
      
      # Record the bet
      cursor.execute(
          "INSERT INTO bets (user_id, bet_type, bet_value, amount) VALUES (%s, %s, %s, %s)",
          (user_id, bet_type, bet_value, amount)
      )
      bet_id = cursor.lastrowid
      
      # Record transaction
      cursor.execute(
          "INSERT INTO transactions (user_id, amount, transaction_type) VALUES (%s, %s, %s)",
          (user_id, -amount, 'bet')
      )
      
      db.commit()
      cursor.close()
      
      return jsonify({
          'message': 'Bet placed successfully',
          'bet_id': bet_id
      }), 200
      
  except Error as e:
      db.rollback()
      return jsonify({'error': 'Database error'}), 500

def spin_wheel_handler():
  if request.method != 'POST':
    return jsonify({'error': 'Method not allowed'}), 405
  
  user_id = request.args.get('user_id')
  if not user_id:
    return jsonify({'error': 'user_id required'}), 400
  
  try:
    user_id = int(user_id)
  except ValueError:
    return jsonify({'error': 'Invalid user_id'}), 400
  
  # Spin the wheel
  winning_number, winning_color = spin_wheel()
  
  db = None
  try:
    db = get_db()
    cursor = db.cursor(dictionary=True)
    # Get all pending bets for this user
    cursor.execute(
        "SELECT id, bet_type, bet_value, amount FROM bets WHERE user_id = %s AND is_winner IS NULL ORDER BY id ASC",
        (user_id,)
    )
    bets = cursor.fetchall()
    total_payout = 0
    processed_bets = []
    
    for bet in bets:
      bet_id = bet['id']
      bet_type = bet['bet_type']
      bet_value = bet['bet_value']
      bet_amount = float(bet['amount'])
      
      # Calculate payout
      payout = calculate_payout_amount(bet_type, bet_value, winning_number, bet_amount)
      is_winner = payout > 0
      # Update bet
      cursor.execute(
        "UPDATE bets SET is_winner = %s, result = %s WHERE id = %s",
        (is_winner, winning_number, bet_id)
      )
      # If winner, add payout to balance
      if is_winner:
        total_payout += payout
        cursor.execute(
          "UPDATE users SET balance = balance + %s WHERE id = %s",
          (payout, user_id)
        )
        # Record winning transaction
        cursor.execute(
          "INSERT INTO transactions (user_id, amount, transaction_type) VALUES (%s, %s, %s)",
          (user_id, payout, 'win')
        )
      processed_bets.append({
        'bet_id': bet_id,
        'bet_type': bet_type,
        'bet_value': bet_value,
        'amount': bet_amount,
        'payout': payout,
        'is_winner': is_winner
      })
    db.commit()
    cursor.close()
  
    result = SpinResult(number=winning_number, color=winning_color)
    return jsonify({
      'result': result.to_dict(),
      'payout': total_payout,
      'is_winner': total_payout > 0,
      'processed_bets': processed_bets
    }), 200
    
  except Error as e:
    if db:
      db.rollback()
    print(f"Spin wheel error: {e}")
    traceback.print_exc()
    return jsonify({'error': f'Database error: {str(e)}'}), 500
  except Exception as e:
    if db:
      db.rollback()
    print(f"Spin wheel error: {e}")
    traceback.print_exc()
    return jsonify({'error': f'Error: {str(e)}'}), 500

def get_bets_handler():
    """Get user's bet history"""
    user_id = request.args.get('user_id')
    
    if not user_id:
        return jsonify({'error': 'user_id required'}), 400
    
    try:
        user_id = int(user_id)
    except ValueError:
        return jsonify({'error': 'Invalid user_id'}), 400
    
    try:
        db = get_db()
        cursor = db.cursor(dictionary=True)
        
        cursor.execute(
            "SELECT id, bet_type, bet_value, amount, is_winner, result, created_at FROM bets WHERE user_id = %s ORDER BY created_at DESC LIMIT 10",
            (user_id,)
        )
        bets_data = cursor.fetchall()
        cursor.close()
        
        bets = []
        for bet_data in bets_data:
            bet = Bet(
                id=bet_data['id'],
                user_id=user_id,
                bet_type=bet_data['bet_type'],
                bet_value=bet_data['bet_value'],
                amount=float(bet_data['amount']),
                is_winner=bet_data['is_winner'],
                result=bet_data['result'],
                created_at=bet_data['created_at']
            )
            bets.append(bet.to_dict())
        
        return jsonify(bets), 200
        
    except Error as e:
        return jsonify({'error': 'Database error'}), 500

def cash_in_handler():
    """Handle adding funds to user account"""
    if request.method != 'POST':
        return jsonify({'error': 'Method not allowed'}), 405
    
    user_id = request.args.get('user_id')
    if not user_id:
        return jsonify({'error': 'user_id required'}), 400
    
    try:
        user_id = int(user_id)
    except ValueError:
        return jsonify({'error': 'Invalid user_id'}), 400
    
    data = request.get_json()
    amount = data.get('amount')
    
    if not amount:
        return jsonify({'error': 'Amount required'}), 400
    
    try:
        amount = float(amount)
    except ValueError:
        return jsonify({'error': 'Invalid amount'}), 400
    
    if amount <= 0:
        return jsonify({'error': 'Amount must be positive'}), 400
    
    if amount > 10000:
        return jsonify({'error': 'Maximum cash in amount is $10,000'}), 400
    
    try:
        db = get_db()
        cursor = db.cursor()
        
        # Check if user exists
        cursor.execute("SELECT COUNT(*) FROM users WHERE id = %s", (user_id,))
        count = cursor.fetchone()[0]
        
        if count == 0:
            db.rollback()
            cursor.close()
            return jsonify({'error': 'User not found'}), 404
        
        # Add amount to user's balance
        cursor.execute(
            "UPDATE users SET balance = balance + %s WHERE id = %s",
            (amount, user_id)
        )
        
        # Record transaction
        cursor.execute(
            "INSERT INTO transactions (user_id, amount, transaction_type) VALUES (%s, %s, %s)",
            (user_id, amount, 'deposit')
        )
        
        # Get updated balance
        cursor.execute("SELECT balance FROM users WHERE id = %s", (user_id,))
        new_balance = float(cursor.fetchone()[0])
        
        db.commit()
        cursor.close()
        
        return jsonify({
            'message': 'Funds added successfully',
            'balance': new_balance
        }), 200
        
    except Error as e:
        db.rollback()
        return jsonify({'error': 'Database error'}), 500

def cash_out_handler():
    """Handle withdrawing funds from user account"""
    if request.method != 'POST':
        return jsonify({'error': 'Method not allowed'}), 405
    
    user_id = request.args.get('user_id')
    if not user_id:
        return jsonify({'error': 'user_id required'}), 400
    
    try:
        user_id = int(user_id)
    except ValueError:
        return jsonify({'error': 'Invalid user_id'}), 400
    
    data = request.get_json()
    amount = data.get('amount')
    
    if not amount:
        return jsonify({'error': 'Amount required'}), 400
    
    try:
        amount = float(amount)
    except ValueError:
        return jsonify({'error': 'Invalid amount'}), 400
    
    if amount <= 0:
        return jsonify({'error': 'Amount must be positive'}), 400
    
    try:
        db = get_db()
        cursor = db.cursor()
        
        # Transaction is already active due to autocommit=False
        
        # Check user balance
        cursor.execute("SELECT balance FROM users WHERE id = %s FOR UPDATE", (user_id,))
        result = cursor.fetchone()
        
        if not result:
            db.rollback()
            cursor.close()
            return jsonify({'error': 'User not found'}), 404
        
        balance = float(result[0])
        
        if balance < amount:
            db.rollback()
            cursor.close()
            return jsonify({'error': 'Insufficient balance'}), 400
        
        # Deduct amount from user's balance
        cursor.execute(
            "UPDATE users SET balance = balance - %s WHERE id = %s",
            (amount, user_id)
        )
        
        # Record transaction
        cursor.execute(
            "INSERT INTO transactions (user_id, amount, transaction_type) VALUES (%s, %s, %s)",
            (user_id, -amount, 'withdrawal')
        )
        
        # Get updated balance
        cursor.execute("SELECT balance FROM users WHERE id = %s", (user_id,))
        new_balance = float(cursor.fetchone()[0])
        
        db.commit()
        cursor.close()
        
        return jsonify({
            'message': 'Funds withdrawn successfully',
            'balance': new_balance
        }), 200
        
    except Error as e:
        db.rollback()
        return jsonify({'error': 'Database error'}), 500
