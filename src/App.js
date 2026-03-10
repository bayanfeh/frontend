import './App.css';
import { useState, useEffect, useCallback } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate, Link, useLocation } from "react-router-dom";
import { FormControl, InputLabel, AppBar, Toolbar, Snackbar, Typography, Button, Box, Alert, TextField, Select, MenuItem } from '@mui/material';
import CurrencyExchangeIcon from '@mui/icons-material/CurrencyExchange';
import { DataGrid } from '@mui/x-data-grid';
import UserCredentialsDialog from "./UserCredentialsDialog/UserCredentialsDialog";
import { getUserToken, saveUserToken, clearUserToken } from "./localStorage";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  ResponsiveContainer
} from "recharts";

var SERVER_URL = "http://127.0.0.1:5000";
const FULL_NAME_ROUTE = "bayan-el-hajj";

const States = {
  PENDING: "PENDING",
  USER_CREATION: "USER_CREATION",
  USER_LOG_IN: "USER_LOG_IN",
  USER_AUTHENTICATED: "USER_AUTHENTICATED",
};

function ProofPanel() {
  const location = useLocation();
  const [time, setTime] = useState(new Date().toLocaleString());

  useEffect(() => {
    const interval = setInterval(() => {
      setTime(new Date().toLocaleString());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <Box sx={{ position: "fixed", top: 10, right: 10, background: "#eee", padding: 1 }}>
      <Typography variant="body2">Bayan El Hajj</Typography>
      <Typography variant="body2">{time}</Typography>
      <Typography variant="body2">{location.pathname}</Typography>
    </Box>
  );
}

function App() {
  let [userToken, setUserToken] = useState(getUserToken());
  let [authState, setAuthState] = useState(States.PENDING);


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


  return (
    <Router>
      <ProofPanel />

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
            <Box sx={{ marginLeft: 40}} />
            {userToken !== null ? (
            <>
              <Button component={Link} to={`/${FULL_NAME_ROUTE}/dashboard`} color="inherit">Dashboard</Button>
              <Button component={Link} to={`/${FULL_NAME_ROUTE}/graph`} color="inherit">Graph</Button>
              <Button component={Link} to={`/${FULL_NAME_ROUTE}/transactions`} color="inherit">Transactions</Button>
              <Button component={Link} to={`/${FULL_NAME_ROUTE}/marketplace`} color="inherit">Marketplace</Button>
              <Button component={Link} to={`/${FULL_NAME_ROUTE}/alerts`} color="inherit">Alerts</Button>
              <Button color="inherit" onClick={logout}>Logout</Button>
            </>
          ) : (
            <>
              <Button color="inherit" onClick={() => setAuthState(States.USER_CREATION)}>Register</Button>
              <Button color="inherit" onClick={() => setAuthState(States.USER_LOG_IN)}>Login</Button>
            </>
          )}
        </Toolbar>
      </AppBar>

      <Routes>
        <Route path="/" element={<Navigate to={`/${FULL_NAME_ROUTE}/dashboard`} />} />
        <Route path={`/${FULL_NAME_ROUTE}/dashboard`} element={<Dashboard />} />
        <Route path={`/${FULL_NAME_ROUTE}/graph`} element={<Graph userToken={userToken} />} />
        <Route path={`/${FULL_NAME_ROUTE}/transactions`} element={<Transactions userToken={userToken} />} />
        <Route path={`/${FULL_NAME_ROUTE}/marketplace`} element={<Marketplace userToken={userToken} />} />
        <Route path={`/${FULL_NAME_ROUTE}/alerts`} element={<Alerts userToken={userToken} />} />
      </Routes>

  

      </Router>
  );
}

function Dashboard() {
  const [startDate, setStartDate] = useState(null);
  const [endDate, setEndDate] = useState(null);

  const [analytics, setAnalytics] = useState(null);
  const [error, setError] = useState("");

  const [insights, setInsights] = useState(null);

  let [buyUsdRate, setBuyUsdRate] = useState(null);
  let [sellUsdRate, setSellUsdRate] = useState(null);
  let [calcAmount, setCalcAmount] = useState("");
  let [calcDirection, setCalcDirection] = useState("usd-to-lbp");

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

  function fetchAnalytics() {
    setError("");
    fetch(`${SERVER_URL}/analytics`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        start_time: startDate,
        end_time: endDate
      })
    })
      .then(res => {

        if (res.status === 400) {
          throw new Error("Invalid date range");
        }

        if (!res.ok) {
          throw new Error("Server error");
        }

        return res.json();
      })
      .then(data => {

        setAnalytics(data);

        generateInsights(data);

      })
      .catch(err => {
        setError(err.message);
      });
  }

  function generateInsights(data) {

    const maxRate = data.max_usd_to_lbp_rate;
    const minRate = data.min_usd_to_lbp_rate;
    const avgRate = data.avg_usd_to_lbp_rate;

    if (!maxRate || !minRate) return;

    const percentChange = ((maxRate - minRate) / minRate) * 100;

    let trend = "Stable";
    if (percentChange > 5) trend = "Upward";
    if (percentChange < -5) trend = "Downward";

    let volatility = "Low";
    if (percentChange > 10) volatility = "High";
    else if (percentChange > 5) volatility = "Medium";

    const spike = maxRate - minRate;

    setInsights({
      percentChange: percentChange.toFixed(2),
      trend,
      volatility,
      spike
    });
  }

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
  return (
    <div className="dashboard">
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
      <Typography variant="h4" gutterBottom>
        Exchange Rate Analytics
      </Typography>

      <Box sx={{ marginTop: 4 }} />

      {/* Date Range */}

      <Typography variant="h6">
        Select Date Range
      </Typography>

      <Box sx={{ display: "flex", gap: 2, marginTop: 2 }}>

        <TextField
          label="From"
          type="date"
          InputLabelProps={{ shrink: true }}
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
        />

        <TextField
          label="To"
          type="date"
          InputLabelProps={{ shrink: true }}
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
        />

        <Button
          variant="contained"
          onClick={fetchAnalytics}
        >
          Refresh
        </Button>

      </Box>

      {/* Error Handling */}

      {error && (
        <Alert severity="error" sx={{ marginTop: 2 }}>
          {error}
        </Alert>
      )}

      {/* Analytics Section */}

      {analytics && (

        <Box sx={{ marginTop: 4 }}>

          <Typography variant="h6">
            Analytics
          </Typography>

          <Typography>
            Max USD→LBP Rate: {analytics.max_usd_to_lbp_rate}
          </Typography>

          <Typography>
            Min USD→LBP Rate: {analytics.min_usd_to_lbp_rate}
          </Typography>

          <Typography>
            Average USD→LBP Rate: {analytics.avg_usd_to_lbp_rate}
          </Typography>

          <Typography>
            Max LBP→USD Rate: {analytics.max_lbp_to_usd_rate}
          </Typography>

          <Typography>
            Min LBP→USD Rate: {analytics.min_lbp_to_usd_rate}
          </Typography>

          <Typography>
            Average LBP→USD Rate: {analytics.avg_lbp_to_usd_rate}
          </Typography>

        </Box>
      )}

      {/* Insights Section */}

      {insights && (

        <Box sx={{ marginTop: 4 }}>

          <Typography variant="h6">
            Insights
          </Typography>

          <Typography>
            Percentage Change: {insights.percentChange}%
          </Typography>

          <Typography>
            Trend: {insights.trend}
          </Typography>

          <Typography>
            Volatility: {insights.volatility}
          </Typography>

          <Typography>
            Biggest Spike: {insights.spike}
          </Typography>

        </Box>

      )}

    </div> 

    </div>

  );
}

// function Dashboard() {
//   let [buyUsdRate, setBuyUsdRate] = useState(null);
//   let [sellUsdRate, setSellUsdRate] = useState(null);
//   let [lbpInput, setLbpInput] = useState("");
//   let [usdInput, setUsdInput] = useState("");
//   let [transactionType, setTransactionType] = useState("usd-to-lbp");
//   let [userToken, setUserToken] = useState(getUserToken());
//   let [authState, setAuthState] = useState(States.PENDING);
//   let [calcAmount, setCalcAmount] = useState("");
//   let [calcDirection, setCalcDirection] = useState("usd-to-lbp");
//   let [userTransactions, setUserTransactions] = useState([]);

//     function fetchRates()
//     { fetch(`${SERVER_URL}/exchangeRate`)
//         .then(response => response.json())
//         .then(data => {
//             if (data.usd_to_lbp_rate) {
//                 setBuyUsdRate(data.usd_to_lbp_rate);
//             } else {
//                 setBuyUsdRate("Not available yet");
//             }
//             if (data.lbp_to_usd_rate) {
//                 setSellUsdRate(data.lbp_to_usd_rate);
//             } else {
//                 setSellUsdRate("Not available yet");
//             }
//         });
//     }
//   useEffect(fetchRates, []);

//   function calculateExchange() {
//     if (!calcAmount) return "";

//     if (calcDirection === "usd-to-lbp" && buyUsdRate) {
//       return calcAmount * buyUsdRate;
//     }

//     if (calcDirection === "lbp-to-usd" && sellUsdRate) {
//       return calcAmount * sellUsdRate;
//     }

//       return "Rate not available";
//   }

// const fetchUserTransactions = useCallback(() =>
//       { fetch(`${SERVER_URL}/transaction`, {
//           headers: {
//               Authorization: `bearer ${userToken}`,
//           },
//       })
//           .then((response) => response.json())
//           .then((transactions) => setUserTransactions(transactions));
//       }, [userToken]);
//       useEffect(() =>
//           { if (userToken)
//           {
//               fetchUserTransactions();
//           }
//       }, [fetchUserTransactions, userToken]);

//     function addItem() {
//     const headers = {
//       "Content-Type": "application/json"
//     };
//     if (userToken) {
//       headers["Authorization"] = `Bearer ${userToken}`;
//     }
//     fetch(`${SERVER_URL}/transaction`, {
//       method: "POST",
//       headers: headers,
//       body: JSON.stringify({
//         usd_amount: usdInput,
//         lbp_amount: lbpInput,
//         usd_to_lbp: transactionType === "usd-to-lbp"
//       })
//     })
//     .then(response => response.json())
//     .then(() => {
//       fetchRates();
//     });
//   }

//   return (
//       <div className="dashboard">
//           <div className="header">
//               <Typography variant="h4" gutterBottom>Welcome to the LBP Exchange Tracker</Typography>
//           </div>

//           <div className="wrapper">
//               <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}></Box>
//               <Typography variant="h5" gutterBottom>Today's Exchange Rate</Typography>
//               <p>LBP to USD Exchange Rate</p>
//               <Typography variant="h6">
//                 Buy USD: <span id="buy-usd-rate">{buyUsdRate ? buyUsdRate : "Not available yet"}</span>
//               </Typography>
//               <Typography variant="h6">
//                 Sell USD: <span id="sell-usd-rate">{sellUsdRate ? sellUsdRate : "Not available yet"}</span>
//               </Typography>
              
//               <hr />
//               <Typography variant="h5" sx={{ display: "flex", alignItems: "center", gap: 1 }}>
//                 <CurrencyExchangeIcon />
//                 Currency Calculator
//               </Typography>
//               <h2>Currency Calculator</h2>

//               <TextField
//                 fullWidth
//                 label="Enter Amount"
//                 type="number"
//                 value={calcAmount}
//                 onChange={(e) => setCalcAmount(e.target.value)}
//                 sx={{ marginBottom: 2 }}
//               />

//               <Select
//                 fullWidth
//                 value={calcDirection}
//                 onChange={(e) => setCalcDirection(e.target.value)}
//                 sx={{ marginBottom: 1 }}
//               >
//                 <MenuItem value="usd-to-lbp">USD → LBP</MenuItem>
//                 <MenuItem value="lbp-to-usd">LBP → USD</MenuItem>
//               </Select>

//               <Typography variant="h6">
//                 Result: {calculateExchange()}
//               </Typography>

//           </div>
//           <div className="wrapper">
//               <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}></Box>
//               <h2>Record a recent transaction</h2>
//               <form name="transaction-entry">

//                   <div className="amount-input">
//                       <label htmlFor="lbp-amount">LBP Amount</label>
//                       <TextField id="lbp-amount" type="number" value={lbpInput} onChange={e =>setLbpInput(e.target.value)}/>
//                   </div>

//                   <div className="amount-input">
//                       <label htmlFor="usd-amount">USD Amount</label>
//                       <TextField id="usd-amount" type="number" value={usdInput} onChange={e =>setUsdInput(e.target.value)}/>
//                   </div>

//                   <FormControl fullWidth margin="normal">
//                     <InputLabel>Transaction Type</InputLabel>
//                     <Select
//                       value={transactionType}
//                       label="Transaction Type"
//                       onChange={e => setTransactionType(e.target.value)}
//                     >
//                       <MenuItem value="usd-to-lbp">USD to LBP</MenuItem>
//                       <MenuItem value="lbp-to-usd">LBP to USD</MenuItem>
//                     </Select>
//                   </FormControl>

//                   <Button
//                     variant="contained"
//                     color="primary"
//                     fullWidth
//                     sx={{ marginTop: 2 }} 
//                     onClick={addItem}>Add</Button>
//               </form>
//               {userToken && (
//                   <div className="wrapper">
//                       <Typography variant="h5">Your Transactions</Typography>
//                       <DataGrid
//                         rows={userTransactions}
//                         columns={[
//                           { field: "id", headerName: "ID", width: 90 },
//                           { field: "usd_amount", headerName: "USD Amount", width: 150 },
//                           { field: "lbp_amount", headerName: "LBP Amount", width: 150 },
//                           { field: "usd_to_lbp", headerName: "USD to LBP", width: 150 }
//                         ]}
//                         autoHeight
//                       />
//                   </div>
//                 )}
//           </div>
//       </div>
//   );
// }


function Graph() {
  const [history, setHistory] = useState([]);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [interval, setIntervalValue] = useState("daily");

  function fetchHistory() {
    fetch(`${SERVER_URL}/history`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        start_time: startDate,
        end_time: endDate,
        interval: interval
      })
    })
      .then(res => res.json())
      .then(data => setHistory(data));
  }

  return (
    <Box sx={{ p: 4 }}>
      <Typography variant="h4" sx={{ mb: 3 }}>
        Exchange Rate History
      </Typography>

      {/* Controls */}
      <Box sx={{ display: "flex", gap: 2, mb: 4 }}>

        <TextField
          label="Start Date"
          type="date"
          InputLabelProps={{ shrink: true }}
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
        />

        <TextField
          label="End Date"
          type="date"
          InputLabelProps={{ shrink: true }}
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
        />

        <TextField
          select
          label="Interval"
          value={interval}
          onChange={(e) => setIntervalValue(e.target.value)}
          sx={{ width: 150 }}
        >
          <MenuItem value="daily">Daily</MenuItem>
          <MenuItem value="hourly">Hourly</MenuItem>
        </TextField>

        <Button
          variant="contained"
          onClick={fetchHistory}
        >
          Load Data
        </Button>

      </Box>

      {/* Graph */}
      <ResponsiveContainer width="100%" height={400}>
        <LineChart data={history}>
          <CartesianGrid strokeDasharray="3 3" />

          <XAxis dataKey="time" />

          <YAxis />

          <Tooltip />

          <Legend />

          <Line
            type="monotone"
            dataKey="avg_usd_to_lbp_rate"
            name="USD → LBP"
          />

          <Line
            type="monotone"
            dataKey="avg_lbp_to_usd_rate"
            name="LBP → USD"
          />

        </LineChart>
      </ResponsiveContainer>

    </Box>
  );
}


function Transactions() {
  let [userTransactions, setUserTransactions] = useState([]);
  let [lbpInput, setLbpInput] = useState("");
  let [usdInput, setUsdInput] = useState("");
  let [transactionType, setTransactionType] = useState("usd-to-lbp");
  let [userToken, setUserToken] = useState(getUserToken());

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
      fetchUserTransactions();
    });
  }

  return (
    <Box sx={{ p: 4 }}>
      <Typography variant="h4">Transactions</Typography>

      <TextField label="USD" value={usdInput} onChange={e => setUsdInput(e.target.value)} />
      <TextField label="LBP" value={lbpInput} onChange={e => setLbpInput(e.target.value)} />
      <Select value={transactionType} onChange={e => setTransactionType(e.target.value)}>
        <MenuItem value="usd-to-lbp">USD→LBP</MenuItem>
        <MenuItem value="lbp-to-usd">LBP→USD</MenuItem>
      </Select>
      <Button variant="contained" onClick={addItem}>
        Add
      </Button>

      <DataGrid
        rows={userTransactions}
        columns={[
          { field: "id", headerName: "ID", width: 90 },
          { field: "usd_amount", headerName: "USD", width: 150 },
          { field: "lbp_amount", headerName: "LBP", width: 150 }
        ]}
        autoHeight
      />
    </Box>
  );
}

function Marketplace({ userToken }) {
  const [offers, setOffers] = useState([]);

  const [usdAmount, setUsdAmount] = useState("");
  const [lbpAmount, setLbpAmount] = useState("");
  const [usdToLbp, setUsdToLbp] = useState(true);

  const fetchOffers = useCallback(() => {
    fetch("http://127.0.0.1:5000/offers")
      .then(res => res.json())
      .then(data => setOffers(data));
  }, []);

  useEffect(() => {
    fetchOffers();
  }, [fetchOffers]);

  function createOffer() {

    fetch("http://127.0.0.1:5000/offer", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${userToken}`
      },
      body: JSON.stringify({
        usd_amount: Number(usdAmount),
        lbp_amount: Number(lbpAmount),
        usd_to_lbp: usdToLbp
      })
    }).then(fetchOffers);

  }

  function acceptOffer(id) {

    fetch("http://127.0.0.1:5000/offer/accept", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${userToken}`
      },
      body: JSON.stringify({ offer_id: id })
    }).then(fetchOffers);

  }

  return (
    <Box sx={{ p: 4 }}>
      <Typography variant="h4">Marketplace</Typography>

      <TextField
        label="USD Amount"
        value={usdAmount}
        onChange={e => setUsdAmount(e.target.value)}
      />

      <TextField
        label="LBP Amount"
        value={lbpAmount}
        onChange={e => setLbpAmount(e.target.value)}
      />

      <TextField
        select
        label="Trade Direction"
        value={usdToLbp}
        onChange={e => setUsdToLbp(e.target.value === "true")}
        SelectProps={{ native: true }}
      >
        <option value="true">Sell USD for LBP</option>
        <option value="false">Sell LBP for USD</option>
      </TextField>

      <Button variant="contained" onClick={createOffer}>
        Create Offer
      </Button>

      <DataGrid
        rows={offers}
        columns={[
          { field: "id", headerName: "ID", width: 90 },

          { field: "usd_amount", headerName: "USD Amount", width: 150 },

          { field: "lbp_amount", headerName: "LBP Amount", width: 150 },

          {
            field: "usd_to_lbp",
            headerName: "Direction",
            width: 200,
            valueGetter: (params) =>
              params.value ? "Sell USD for LBP" : "Sell LBP for USD"
          },

          {
            field: "actions",
            headerName: "Action",
            width: 150,
            renderCell: (params) => (
              <Button
                variant="outlined"
                onClick={() => acceptOffer(params.row.id)}
              >
                Accept
              </Button>
            )
          }
        ]}
        autoHeight
      />
    </Box>
  );
}


function Alerts() {
  const [alerts, setAlerts] = useState([]);
  const [usdToLbp, setUsdToLbp] = useState(true);
  let [rate, setRate] = useState(null);
  let [greaterThan, setGreaterThan] = useState(true);
  let [userToken, setUserToken] = useState(getUserToken());

  const fetchAlerts = useCallback(() => {
    fetch(`${SERVER_URL}/alerts`, {
      headers: { Authorization: `Bearer ${userToken}` }
    })
      .then(res => res.json())
      .then(data => setAlerts(data));
  }, [userToken]);

  useEffect(() => {
    if (userToken) fetchAlerts();
  }, [fetchAlerts, userToken]);

  function createAlert() {
    fetch("http://127.0.0.1:5000/alert", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${userToken}`
      },
      body: JSON.stringify({ 
        usd_to_lbp: usdToLbp, 
        exchange_rate: rate, 
        greaterthan: greaterThan })
    }).then(fetchAlerts);
  }

  function deleteAlert(id) {
    fetch("http://127.0.0.1:5000/alert/delete", {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${userToken}`
      },
      body: JSON.stringify({ alert_id: id })
    }).then(fetchAlerts);
  }

  return (
    <Box sx={{ p: 4 }}>
      <Typography variant="h4">Alerts</Typography>

      <TextField
        label="Greater Than?"
        value={greaterThan}
        onChange={e => setGreaterThan(e.target.value)}
      />
      <TextField
        label="Exchange Rate"
        value={rate}
        onChange={e => setRate(e.target.value)}
      />
      <TextField
        label="Usd to Lbp"
        value={usdToLbp}
        onChange={e => setUsdToLbp(e.target.value)}
      />
      <Button variant="contained" onClick={createAlert}>
        Add Alert
      </Button>

      <DataGrid
        rows={alerts}
        columns={[
          { field: "id", headerName: "ID", width: 90 },
          { field: "threshold", headerName: "Threshold", width: 150 },
          {
            field: "delete",
            headerName: "Delete",
            renderCell: (params) => (
              <Button color="error" onClick={() => deleteAlert(params.row.id)}>
                Delete
              </Button>
            )
          }
        ]}
        autoHeight
      />
    </Box>
  );
}


export default App;
