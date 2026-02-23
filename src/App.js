import './App.css';
import { useState, useEffect, useCallback } from "react";
import { AppBar, Toolbar, Snackbar } from '@mui/material';
import { Typography, Button, Box, Alert } from '@mui/material';
import UserCredentialsDialog from "./UserCredentialsDialog/UserCredentialsDialog.js";
import { getUserToken, saveUserToken, clearUserToken } from "./localStorage";
import { FormControl, InputLabel, TextField, Select, MenuItem } from "@mui/material";
import CurrencyExchangeIcon from '@mui/icons-material/CurrencyExchange';
import {DataGrid} from '@mui/x-data-grid';

var SERVER_URL = "http://127.0.0.1:5000";
const States =
{ PENDING: "PENDING",
USER_CREATION: "USER_CREATION",
USER_LOG_IN: "USER_LOG_IN",
USER_AUTHENTICATED: "USER_AUTHENTICATED",
};
function App() {
  let [buyUsdRate, setBuyUsdRate] = useState(null);
  let [sellUsdRate, setSellUsdRate] = useState(null);
  let [lbpInput, setLbpInput] = useState("");
  let [usdInput, setUsdInput] = useState("");
  let [transactionType, setTransactionType] = useState("usd-to-lbp");
  let [userToken, setUserToken] = useState(getUserToken());
  let [authState, setAuthState] = useState(States.PENDING);
  let [calcAmount, setCalcAmount] = useState("");
  let [calcDirection, setCalcDirection] = useState("usd-to-lbp");
  let [userTransactions, setUserTransactions] = useState([]);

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
    const headers = {
      "Content-Type": "application/json"
    };
    if (userToken) {
      headers["Authorization"] = `Bearer ${userToken}`;
    }
    fetch(`${SERVER_URL}/transaction`, {
      method: "POST",
      headers: headers,
      body: JSON.stringify({
        usd_amount: usdInput,
        lbp_amount: lbpInput,
        usd_to_lbp: transactionType === "usd-to-lbp"
      })
    })
    .then(response => response.json())
    .then(() => {
      fetchRates();
    });
  }

  function login(username, password) {
      return fetch(`${SERVER_URL}/authentication`,
          { method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body:
            JSON.stringify({ user_name: username,
            password: password,
            }),
          })
            .then((response) => response.json())
            .then((body) =>
              { setAuthState(States.USER_AUTHENTICATED);
              setUserToken(body.token); 
              saveUserToken(body.token);
          });
  }

  function createUser(username, password)
    { return fetch(`${SERVER_URL}/user`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body:
        JSON.stringify({ user_name: username,
        password: password,
      }),
      }).then((response) => login(username, password));
  }

  function logout() { setUserToken(null); clearUserToken(); setAuthState(States.PENDING); }

  function calculateExchange() {
    if (!calcAmount) return "";

    if (calcDirection === "usd-to-lbp" && buyUsdRate) {
      return calcAmount * buyUsdRate;
    }

    if (calcDirection === "lbp-to-usd" && sellUsdRate) {
      return calcAmount * sellUsdRate;
    }

      return "Rate not available";
  }

const fetchUserTransactions = useCallback(() =>
      { fetch(`${SERVER_URL}/transaction`, {
          headers: {
              Authorization: `bearer ${userToken}`,
          },
      })
          .then((response) => response.json())
          .then((transactions) => setUserTransactions(transactions));
      }, [userToken]);
      useEffect(() =>
          { if (userToken)
          {
              fetchUserTransactions();
          }
      }, [fetchUserTransactions, userToken]);

  return (
    <div>
        <UserCredentialsDialog
            open={authState === States.USER_CREATION}
            onClose={() => setAuthState(States.PENDING)}
            onSubmit={(username, password) =>
              createUser(username, password)
            }
            title="Register"
            submitText="Register"
        />
          <UserCredentialsDialog
            open={authState === States.USER_LOG_IN}
            onClose={() => setAuthState(States.PENDING)}
            onSubmit={(username, password) =>
              login(username, password)
            }
            title="Login"
            submitText="Login"
        />
        <Snackbar
          elevation={6}
          variant="filled"
          open={authState === States.USER_AUTHENTICATED}
          autoHideDuration={2000}
          onClose={() => setAuthState(States.PENDING)}
        >
          <Alert severity="success">Success</Alert>
        </Snackbar>
        <AppBar position="static">
          <Toolbar>
            <Typography variant="h5">LBP-USD Exchange Tracker Application</Typography>
            <Box sx={{ marginLeft: 110}} />
            {userToken !== null ? (
              <Button color="inherit" onClick={logout}>
                Logout
              </Button>
              ) : (
            <div>
                <Button color="inherit" onClick={() => setAuthState(States.USER_CREATION)}>Register</Button>
                <Button color="inherit" onClick={() => setAuthState(States.USER_LOG_IN)}>Login</Button>
            </div>
            )}
            {/* classes={{ root: "nav"}} */}
          </Toolbar>
        </AppBar>
          <div className="header">
              <Typography variant="h4" gutterBottom>Welcome to the LBP Exchange Tracker</Typography>
          </div>

          <div className="wrapper">
              <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}></Box>
              <Typography variant="h5" gutterBottom>Today's Exchange Rate</Typography>
              <p>LBP to USD Exchange Rate</p>
              <Typography variant="h6">
                Buy USD: <span id="buy-usd-rate">{buyUsdRate ? buyUsdRate : "Not available yet"}</span>
              </Typography>
              <Typography variant="h6">
                Sell USD: <span id="sell-usd-rate">{sellUsdRate ? sellUsdRate : "Not available yet"}</span>
              </Typography>
              
              <hr />
              <Typography variant="h5" sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <CurrencyExchangeIcon />
                Currency Calculator
              </Typography>
              <h2>Currency Calculator</h2>

              <TextField
                fullWidth
                label="Enter Amount"
                type="number"
                value={calcAmount}
                onChange={(e) => setCalcAmount(e.target.value)}
                sx={{ marginBottom: 2 }}
              />

              <Select
                fullWidth
                value={calcDirection}
                onChange={(e) => setCalcDirection(e.target.value)}
                sx={{ marginBottom: 1 }}
              >
                <MenuItem value="usd-to-lbp">USD → LBP</MenuItem>
                <MenuItem value="lbp-to-usd">LBP → USD</MenuItem>
              </Select>

              <Typography variant="h6">
                Result: {calculateExchange()}
              </Typography>

          </div>
          <div className="wrapper">
              <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}></Box>
              <h2>Record a recent transaction</h2>
              <form name="transaction-entry">

                  <div className="amount-input">
                      <label htmlFor="lbp-amount">LBP Amount</label>
                      <TextField id="lbp-amount" type="number" value={lbpInput} onChange={e =>setLbpInput(e.target.value)}/>
                  </div>

                  <div className="amount-input">
                      <label htmlFor="usd-amount">USD Amount</label>
                      <TextField id="usd-amount" type="number" value={usdInput} onChange={e =>setUsdInput(e.target.value)}/>
                  </div>

                  <FormControl fullWidth margin="normal">
                    <InputLabel>Transaction Type</InputLabel>
                    <Select
                      value={transactionType}
                      label="Transaction Type"
                      onChange={e => setTransactionType(e.target.value)}
                    >
                      <MenuItem value="usd-to-lbp">USD to LBP</MenuItem>
                      <MenuItem value="lbp-to-usd">LBP to USD</MenuItem>
                    </Select>
                  </FormControl>

                  <Button
                    variant="contained"
                    color="primary"
                    fullWidth
                    sx={{ marginTop: 2 }} 
                    onClick={addItem}>Add</Button>
              </form>
              {userToken && (
                  <div className="wrapper">
                      <Typography variant="h5">Your Transactions</Typography>
                      <DataGrid
                        rows={userTransactions}
                        columns={[
                          { field: "id", headerName: "ID", width: 90 },
                          { field: "usd_amount", headerName: "USD Amount", width: 150 },
                          { field: "lbp_amount", headerName: "LBP Amount", width: 150 },
                          { field: "usd_to_lbp", headerName: "USD to LBP", width: 150 }
                        ]}
                        autoHeight
                      />
                  </div>
                )}
          </div>
    </div>
  );
}

export default App;
