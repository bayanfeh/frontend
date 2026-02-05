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

    if (type == "usd-to-lbp") {
        buyUsdTransactions.push(usdAmount / lbpAmount);
    } else if (type == "lbp-to-usd") {
        sellUsdTransactions.push(lbpAmount / usdAmount);
    }

    lbpAmountInput.value = "";
    usdAmountInput.value = "";
    
    updateRates();
}

function updateRates() {
    if (buyUsdTransactions.length === 0) {
        buyUsdRate.innerText = "Not available yet";
    } else {
        var sumBuy = 0;
        for (var i = 0; i < buyUsdTransactions.length; i++) {
            sumBuy += buyUsdTransactions[i];
        }
        var avgBuy = sumBuy / buyUsdTransactions.length;
        buyUsdRate.innerText = avgBuy.toFixed(2);
    }

    if (sellUsdTransactions.length === 0) {
        sellUsdRate.innerText = "Not available yet";
    } else {
        var sumSell = 0;
        for (var j = 0; j < sellUsdTransactions.length; j++) {
            sumSell += sellUsdTransactions[j];
        }
        var avgSell = sumSell / sellUsdTransactions.length;
        sellUsdRate.innerText = avgSell.toFixed(2);
    }
}