import './App.css';
import { useState, useEffect } from "react";

var SERVER_URL = "http://127.0.0.1:5000";
function App() {
  let [buyUsdRate, setBuyUsdRate] = useState(null);
  let [sellUsdRate, setSellUsdRate] = useState(null);
  let [lbpInput, setLbpInput] = useState("");
  let [usdInput, setUsdInput] = useState("");
  let [transactionType, setTransactionType] = useState("usd-to-lbp");

  function fetchRates()
    { fetch(`${SERVER_URL}/exchangeRate`)
        .then(response => response.json())
        .then(data => {
            if (data.usd_to_lbp_rate) {
                setBuyUsdRate(data.usd_to_lbp_rate);
            } else {
                setBuyUsdRate("Not available yet");
            }
            if (data.lbp_to_usd_rate) {
                setSellUsdRate(data.lbp_to_usd_rate);
            } else {
                setSellUsdRate("Not available yet");
            }
        });
    }
  useEffect(fetchRates, []);

  function addItem() {
  fetch(`${SERVER_URL}/transaction`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      usd_amount: usdInput,
      lbp_amount: lbpInput,
      usd_to_lbp: transactionType === "usd-to-lbp",
      user_id: null
    })
  })
  .then(response => response.json())
  .then(() => {
    fetchRates();
  });
}
  return (
    <div>
          <div className="header">
              <h1>Welcome to the LBP Exchange Tracker</h1>
          </div>

          <div className="wrapper">
              <h2>Today's Exchange Rate</h2>
              <p>LBP to USD Exchange Rate</p>
              <h3>
                Buy USD: <span id="buy-usd-rate">{buyUsdRate ? buyUsdRate : "Not available yet"}</span>
              </h3>
              <h3>Sell USD: <span id="sell-usd-rate">{sellUsdRate ? sellUsdRate : "Not available yet"}</span></h3>  
              
              <hr />

              <h2>Record a recent transaction</h2>
              <form name="transaction-entry">

                  <div className="amount-input">
                      <label htmlFor="lbp-amount">LBP Amount</label>
                      <input id="lbp-amount" type="number" value={lbpInput} onChange={e =>setLbpInput(e.target.value)}/>
                  </div>

                  <div className="amount-input">
                      <label htmlFor="usd-amount">USD Amount</label>
                      <input id="usd-amount" type="number" value={usdInput} onChange={e =>setUsdInput(e.target.value)}/>
                  </div>

                  <select id="transaction-type" value={transactionType} onChange={e => setTransactionType(e.target.value)}>
                      <option value="usd-to-lbp">USD to LBP</option>
                      <option value="lbp-to-usd">LBP to USD</option>
                  </select>

                  <button id="add-button" className="button" type="button" onClick={addItem}>Add</button>
              </form>

          </div>
    </div>
  );
}

export default App;
