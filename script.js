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
    var lbpAmount = lbpAmountInput.value;
    var usdAmount = usdAmountInput.value;
    var type = transactiontype.value;

    if (type == "usd-to-lbp" && lbpAmount && usdAmount) {
        sellUsdTransactions.push(usdAmount / lbpAmount);
    } else if (type == "lbp-to-usd" && lbpAmount && usdAmount) {
        buyUsdTransactions.push(lbpAmount / usdAmount);
    }

    lbpAmountInput.value = "";
    usdAmountInput.value = "";
    
    updateRates();
}

function updateRates() {
    if (buyUsdTransactions.length === 0) {
        buyUsdRate.innerHTML = "Not available yet";
    } else {
        var sumBuy = 0;
        for (var i = 0; i < buyUsdTransactions.length; i++) {
            sumBuy += buyUsdTransactions[i];
        }
        var avgBuy = sumBuy / buyUsdTransactions.length;
        buyUsdRate.innerHTML = avgBuy.toFixed(2);
    }

    if (sellUsdTransactions.length === 0) {
        sellUsdRate.innerHTML = "Not available yet";
    } else {
        var sumSell = 0;
        for (var j = 0; j < sellUsdTransactions.length; j++) {
            sumSell += sellUsdTransactions[j];
        }
        var avgSell = sumSell / sellUsdTransactions.length;
        sellUsdRate.innerHTML = avgSell.toFixed(2);
    }
}