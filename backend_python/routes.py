"""
Routes configuration for the Roulette Wheel Game
Registers all API endpoints
"""

from handlers import (
    register_handler,
    login_handler,
    get_balance_handler,
    place_bet_handler,
    spin_wheel_handler,
    get_bets_handler,
    cash_in_handler,
    cash_out_handler
)

def register_routes(app):
    """Register all API routes with the Flask app"""
    
    # Auth routes
    app.add_url_rule('/register', 'register', register_handler, methods=['POST'])
    app.add_url_rule('/login', 'login', login_handler, methods=['POST'])
    
    # Game routes
    app.add_url_rule('/balance', 'balance', get_balance_handler, methods=['GET'])
    app.add_url_rule('/place-bet', 'place_bet', place_bet_handler, methods=['POST'])
    app.add_url_rule('/spin-wheel', 'spin_wheel', spin_wheel_handler, methods=['POST'])
    app.add_url_rule('/bets', 'bets', get_bets_handler, methods=['GET'])
    app.add_url_rule('/cash-in', 'cash_in', cash_in_handler, methods=['POST'])
    app.add_url_rule('/cash-out', 'cash_out', cash_out_handler, methods=['POST'])
