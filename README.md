## README.md

# MarketSim

**MarketSim** is a high-fidelity financial simulation designed to emulate the dynamics of a live stock exchange. It provides a sandbox environment for users to practice trading, manage a diversified portfolio, and observe how market volatility affects asset valuation.

URL - https://market-sim-henna.vercel.app/

## 🚀 Features
* **Live Price Engine:** Simulates stock price movement using a random walk algorithm with mean reversion.
* **Portfolio Management:** Real-time tracking of holdings, cost basis, and total equity.
* **Transaction History:** A persistent ledger recording all buy/sell orders with timestamps.
* **Dynamic Dashboard:** A clean UI that updates profit/loss metrics instantaneously without page refreshes.
* **Balance Constraints:** Logic to prevent "wash trading" or purchasing beyond available liquidity.

## 🛠️ Technical Stack
* **JavaScript (ES6+):** Engine logic and state synchronization.
* **HTML5:** Structured financial data tables and dashboard layout.
* **CSS3:** Responsive grid system and color-coded indicators (green/red) for market trends.

## 🕹️ How to Use
1. **Clone the repository:**
   ```bash
   git clone https://github.com/HenitJain/MarketSim.git
   ```
2. **Launch:**
   * Open `index.html` in your browser.
3. **Gameplay:**
   * Review the "Available Stocks" list.
   * Use the "Buy" and "Sell" controls to adjust your positions.
   * Monitor your **Total Wealth** (Cash + Market Value) as prices fluctuate.

## 📂 Project Structure
* `index.html`: Main trading terminal interface.
* `market.js`: The "Market Maker" logic responsible for price updates.
* `portfolio.js`: Handles user balance, assets, and transaction validation.
* `README.md`: Documentation.

## ⚙️ Financial Logic
The simulation uses a simplified **Geometric Brownian Motion** concept to update stock prices:
$$S_{t+1} = S_t \times (1 + \mu + \sigma \epsilon)$$
Where $S$ is the stock price, $\mu$ is the expected return (drift), $\sigma$ is volatility, and $\epsilon$ is a random variable. This ensures that while prices move randomly, they stay within realistic bounds.
