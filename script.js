var SERVER_URL = "http://127.0.0.1:5000";

var addButton = document.getElementById("add-button");
addButton.addEventListener("click", addItem);

var lbpAmountInput = document.getElementById("lbp-amount");
var usdAmountInput = document.getElementById("usd-amount");
var transactiontype = document.getElementById("transaction-type");
var buyUsdRate = document.getElementById("buy-usd-rate");
var sellUsdRate = document.getElementById("sell-usd-rate");

var sellUsdTransactions = [];
var buyUsdTransactions = [];

function addItem() {
  fetch(`${SERVER_URL}/transaction`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      usd_amount: usdAmountInput.value,
      lbp_amount: lbpAmountInput.value,
      usd_to_lbp: transactiontype.value == "usd-to-lbp",
      user_id: null
    })
  })
  .then(response => response.json())
  .then(() => {
    fetchRates();
  });
}

function fetchRates()
    { fetch(`${SERVER_URL}/exchangeRate`)
        .then(response => response.json())
        .then(data => {
            if (data.usd_to_lbp_rate) {
                buyUsdRate.innerHTML = data.usd_to_lbp_rate.toFixed(2);
            } else {
                buyUsdRate.innerHTML = "Not available yet";
            }
            if (data.lbp_to_usd_rate) {
                sellUsdRate.innerHTML = data.lbp_to_usd_rate.toFixed(2);
            } else {
                sellUsdRate.innerHTML = "Not available yet";
            }
        });
    }
fetchRates();