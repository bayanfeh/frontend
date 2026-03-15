import './App.css';
import { useState, useEffect, useCallback } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate, Link, useLocation, Outlet } from "react-router-dom";
import { 
  FormControl, InputLabel, AppBar, Toolbar, Snackbar, Typography, 
  Button, Box, Alert, TextField, Select, MenuItem, Paper, 
  Card, CardContent, Grid, IconButton, Chip, Dialog,
  DialogTitle, DialogContent, DialogActions, CircularProgress,
  Tabs, Tab, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, InputAdornment, ListItem, ListItemText
} from '@mui/material';
import {
  CurrencyExchange, Dashboard as DashboardIcon, ShowChart,
  ListAlt, Storefront, NotificationsActive, Star,
  GetApp, Settings, Logout, Login, PersonAdd,
  Delete, Add, Refresh, Warning, Error, Info,
  CheckCircle, Cancel, Visibility, VisibilityOff,
  TrendingUp, TrendingDown, TrendingFlat, Save, Schedule, Today, Edit, List
} from '@mui/icons-material';
import { DataGrid } from '@mui/x-data-grid';
import UserCredentialsDialog from "./UserCredentialsDialog/UserCredentialsDialog";
import { getUserToken, saveUserToken, clearUserToken } from "./localStorage";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  AreaChart,
  Area
} from "recharts";
import { jwtDecode } from "jwt-decode";


const SERVER_URL = "http://127.0.0.1:5000";
const FULL_NAME = "bayan-el-hajj"; 
const RATE_LIMIT_COOLDOWN = 30000; 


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
    <Paper 
      sx={{ 
        position: "fixed", 
        top: 70, 
        right: 20, 
        background: "#1976d2", 
        color: "white",
        padding: 1.5,
        borderRadius: 2,
        zIndex: 1000,
        boxShadow: 3
      }}
    >
      <Typography variant="body2" fontWeight="bold">Student: Bayan El Hajj</Typography>
      <Typography variant="body2">Time: {time}</Typography>
      <Typography variant="body2">Route: {location.pathname}</Typography>
    </Paper>
  );
}

function useRateLimiting() {
  const [isRateLimited, setIsRateLimited] = useState(false);
  const [cooldownTime, setCooldownTime] = useState(0);

  const handleRateLimit = useCallback(() => {
    setIsRateLimited(true);
    setCooldownTime(RATE_LIMIT_COOLDOWN / 1000);

    const interval = setInterval(() => {
      setCooldownTime(prev => {
        if (prev <= 1) {
          clearInterval(interval);
          setIsRateLimited(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, []);

  return { isRateLimited, cooldownTime, handleRateLimit };
}

function useErrorHandler() {
  const [error, setError] = useState(null);
  const [errorType, setErrorType] = useState(null);

  const handleError = useCallback((err, status) => {
    if (status === 401) {
      setError("Session expired. Please login again.");
      setErrorType("auth");
    } else if (status === 403) {
      setError("You don't have permission to perform this action.");
      setErrorType("forbidden");
    } else if (status === 404) {
      setError("Resource not found.");
      setErrorType("notfound");
    } else if (status === 429) {
      setError("Too many requests. Please wait and try again.");
      setErrorType("ratelimit");
    } else if (status === 400) {
      setError(err.message || "Invalid input. Please check your data.");
      setErrorType("validation");
    } else {
      setError("An unexpected error occurred.");
      setErrorType("unknown");
    }
  }, []);

  const clearError = () => {
    setError(null);
    setErrorType(null);
  };

  return { error, errorType, handleError, clearError };
}


function LoadingIndicator() {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
      <CircularProgress />
    </Box>
  );
}


function ErrorDisplay({ error, errorType, onClose }) {
  const getIcon = () => {
    switch(errorType) {
      case 'auth': return <Info color="info" />;
      case 'forbidden': return <Warning color="warning" />;
      case 'ratelimit': return <Error color="error" />;
      case 'validation': return <Warning color="warning" />;
      default: return <Error color="error" />;
    }
  };

  return (
    <Alert 
      severity={errorType === 'auth' ? 'info' : 'error'}
      onClose={onClose}
      icon={getIcon()}
      sx={{ mt: 2, mb: 2 }}
    >
      {error}
    </Alert>
  );
}

const formatDate = (dateString) => {
  if (!dateString) return "N/A";
  try {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return "Invalid Date";
    return date.toLocaleString();
  } catch (e) {
    return "Invalid Date";
  }
};


function App() {
  let [userToken, setUserToken] = useState(getUserToken());
  let [authState, setAuthState] = useState(States.PENDING);
  const [preferences, setPreferences] = useState(null);
  const [userRole, setUserRole] = useState(null);
  const [userName, setUserName] = useState(null);
  const [loading, setLoading] = useState(false);
  const { error, errorType, handleError, clearError } = useErrorHandler();

  function login(username, password) {
    setLoading(true);
    clearError();
    
    return fetch(`${SERVER_URL}/authentication`,
      { method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ 
          user_name: username,
          password: password,
        }),
      })
      .then(async (response) => {
        if (response.status === 429) {
          throw { status: 429, message: "Rate limited" };
        }
        if (response.status === 403) {
          throw { status: 403, message: "Invalid credentials" };
        }
        if (!response.ok) {
          throw { status: response.status, message: "Login failed" };
        }
        return response.json();
      })
      .then((body) => {
        setAuthState(States.USER_AUTHENTICATED);
        setUserToken(body.token);
        saveUserToken(body.token);
        setUserName(username);
        
        const decoded = jwtDecode(body.token);
        setUserRole(decoded.role);
        setLoading(false);
      })
      .catch((err) => {
        setLoading(false);
        handleError(err, err.status);
      });
  }

  useEffect(() => {
    const token = getUserToken();
    if (token) {
      try {
        const decoded = jwtDecode(token);
        if (decoded.exp * 1000 < Date.now()) {
          clearUserToken();
          setAuthState(States.PENDING);
          handleError({ message: "Token expired" }, 401);
        } else {
          setUserToken(token);
          setAuthState(States.USER_AUTHENTICATED);
          setUserRole(decoded.role);
        }
      } catch (err) {
        clearUserToken();
        setAuthState(States.PENDING);
        handleError({ message: "Invalid token" }, 401);
      }
    }
  }, [handleError]);

  function createUser(username, password) {
    setLoading(true);
    clearError();
    
    return fetch(`${SERVER_URL}/user`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ 
        user_name: username,
        password: password,
      }),
    })
    .then(async (response) => {
      if (response.status === 429) {
        throw { status: 429, message: "Rate limited" };
      }
      if (!response.ok) {
        throw { status: response.status, message: "Registration failed" };
      }
      return login(username, password);
    })
    .catch((err) => {
      setLoading(false);
      handleError(err, err.status);
    });
  }

  function logout() { 
    setUserToken(null); 
    clearUserToken(); 
    setAuthState(States.PENDING);
    setUserRole(null);
    setUserName(null);
  }

  if (loading) {
    return <LoadingIndicator />;
  }

  return (
    <Router>
      <ProofPanel />

      <UserCredentialsDialog
        open={authState === States.USER_CREATION}
        onClose={() => setAuthState(States.PENDING)}
        onSubmit={(username, password) => createUser(username, password)}
        title="Register"
        submitText="Register"
      />
      
      <UserCredentialsDialog
        open={authState === States.USER_LOG_IN}
        onClose={() => setAuthState(States.PENDING)}
        onSubmit={(username, password) => login(username, password)}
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
        <Alert severity="success">Successfully authenticated!</Alert>
      </Snackbar>

      {error && (
        <Box sx={{ position: "fixed", top: 120, right: 20, left: 20, zIndex: 1000 }}>
          <ErrorDisplay error={error} errorType={errorType} onClose={clearError} />
        </Box>
      )}

      <AppBar position="static">
        <Toolbar>
          <CurrencyExchange sx={{ mr: 2 }} />
          <Typography variant="h6" sx={{ flexGrow: 1 }}>
            LBP-USD Exchange Tracker
          </Typography>
          
          {userToken !== null ? (
            <>
              {userRole === "ADMIN" && (
                <Button
                  component={Link}
                  to={`/${FULL_NAME}/admin`}
                  color="inherit"
                  startIcon={<DashboardIcon />}
                >
                  Admin
                </Button>
              )}
              <Button component={Link} to={`/${FULL_NAME}/dashboard`} color="inherit" startIcon={<DashboardIcon />}>
                Dashboard
              </Button>
              <Button component={Link} to={`/${FULL_NAME}/graph`} color="inherit" startIcon={<ShowChart />}>
                Graph
              </Button>
              <Button component={Link} to={`/${FULL_NAME}/transactions`} color="inherit" startIcon={<ListAlt />}>
                Transactions
              </Button>
              <Button component={Link} to={`/${FULL_NAME}/marketplace`} color="inherit" startIcon={<Storefront />}>
                Marketplace
              </Button>
              <Button component={Link} to={`/${FULL_NAME}/alerts`} color="inherit" startIcon={<NotificationsActive />}>
                Alerts
              </Button>
              <Button component={Link} to={`/${FULL_NAME}/watchlist`} color="inherit" startIcon={<Star />}>
                Watchlist
              </Button>
              <Button component={Link} to={`/${FULL_NAME}/export`} color="inherit" startIcon={<GetApp />}>
                Export
              </Button>
              <Button component={Link} to={`/${FULL_NAME}/notifications`} color="inherit" startIcon={<Info />}>
                Notifications
              </Button>
              <Button component={Link} to={`/${FULL_NAME}/preferences`} color="inherit" startIcon={<Settings />}>
                Preferences
              </Button>
              <Button color="inherit" onClick={logout} startIcon={<Logout />}>
                Logout
              </Button>
            </>
          ) : (
            <>
              <Button color="inherit" onClick={() => setAuthState(States.USER_CREATION)} startIcon={<PersonAdd />}>
                Register
              </Button>
              <Button color="inherit" onClick={() => setAuthState(States.USER_LOG_IN)} startIcon={<Login />}>
                Login
              </Button>
            </>
          )}
        </Toolbar>
      </AppBar>

      <Box sx={{ p: 3, mt: 2 }}>
        <Routes>
          <Route path="/" element={<Navigate to={`/${FULL_NAME}/dashboard`} />} />
          <Route path={`/${FULL_NAME}/dashboard`} element={<Dashboard userToken={userToken} />} />
          <Route path={`/${FULL_NAME}/graph`} element={<Graph userToken={userToken} />} />
          <Route path={`/${FULL_NAME}/transactions`} element={<Transactions userToken={userToken} />} />
          <Route path={`/${FULL_NAME}/marketplace`} element={<Marketplace userToken={userToken} />} />
          <Route path={`/${FULL_NAME}/alerts`} element={<Alerts userToken={userToken} />} />
          <Route path={`/${FULL_NAME}/watchlist`} element={<Watchlist userToken={userToken} />} />
          <Route path={`/${FULL_NAME}/export`} element={<ExportTransactions userToken={userToken} />} />
          <Route path={`/${FULL_NAME}/notifications`} element={<Notifications userToken={userToken} />} />
          <Route path={`/${FULL_NAME}/preferences`} element={<Preferences userToken={userToken} setPreferences={setPreferences} />} />
          <Route
            path={`/${FULL_NAME}/admin/*`}
            element={<AdminPanel userToken={userToken} userRole={userRole} />}
          >
            <Route path="users" element={<AdminUsers userToken={userToken} />} />
            <Route path="stats" element={<AdminStats userToken={userToken} />} />
            <Route path="logs" element={<AdminLogs userToken={userToken} />} />
            <Route path="quality" element={<DataQuality userToken={userToken} />} />
            <Route path="backup" element={<BackupRestore userToken={userToken} />} />
          </Route>
        </Routes>
      </Box>
    </Router>
  );
}

function Dashboard({ userToken }) {
  const [startDate, setStartDate] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() - 7);
    return date.toISOString().split('T')[0];
  });
  
  const [endDate, setEndDate] = useState(() => {
    return new Date().toISOString().split('T')[0];
  });
  
  const [analytics, setAnalytics] = useState(null);
  let [buyUsdRate, setBuyUsdRate] = useState(null);
  let [sellUsdRate, setSellUsdRate] = useState(null);
  let [lbpInput, setLbpInput] = useState("");
  let [usdInput, setUsdInput] = useState("");
  let [transactionType, setTransactionType] = useState("usd-to-lbp");
  const [insights, setInsights] = useState(null);
  const [calcAmount, setCalcAmount] = useState("");
  const [calcDirection, setCalcDirection] = useState("usd-to-lbp");
  const [loading, setLoading] = useState(false);
  const [ratesLoading, setRatesLoading] = useState(false);
  const { error, errorType, handleError, clearError } = useErrorHandler();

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

  const fetchAnalytics = useCallback(() => {
    if (!startDate || !endDate) {
      handleError({ message: "Please select both start and end dates" }, 400);
      return;
    }

    setLoading(true);
    clearError();
    const requestBody = {
      start_time: startDate,
      end_time: endDate
    };
    
    console.log("Fetching analytics with:", requestBody);

    fetch(`${SERVER_URL}/analytics`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(userToken && { Authorization: `Bearer ${userToken}` })
      },
      body: JSON.stringify(requestBody)
    })
      .then(async res => {
        if (res.status === 429) throw { status: 429 };
        if (res.status === 400) {
          const data = await res.json();
          throw { status: 400, message: data.error || "Invalid date range" };
        }
        if (!res.ok) throw { status: res.status };
        return res.json();
      })
      .then(data => {
        console.log("Analytics data received:", data);
        setAnalytics(data);
        generateInsights(data);
        setLoading(false);
      })
      .catch(err => {
        console.error("Analytics error:", err);
        handleError(err, err.status);
        setLoading(false);
      });
  }, [startDate, endDate, userToken, handleError, clearError]);

  const generateInsights = (data) => {
    const maxRate = data.max_usd_to_lbp_rate || 0;
    const minRate = data.min_usd_to_lbp_rate || 0;
    const avgRate = data.avg_usd_to_lbp_rate || 0;

    if (maxRate === 0 || minRate === 0) {
      setInsights({
        percentChange: "0.00",
        trend: "No Data",
        trendIcon: <Info color="info" />,
        volatility: "N/A",
        biggestSpike: "0.00",
        avgRate: avgRate.toFixed(2)
      });
      return;
    }

    const percentChange = minRate ? ((maxRate - minRate) / minRate) * 100 : 0;
    
    let trend = "Stable";
    let trendIcon = <TrendingFlat color="info" />;
    if (percentChange > 5) {
      trend = "Upward";
      trendIcon = <TrendingUp color="success" />;
    }
    if (percentChange < -5) {
      trend = "Downward";
      trendIcon = <TrendingDown color="error" />;
    }

    let volatility = "Low";
    if (percentChange > 20) volatility = "High";
    else if (percentChange > 10) volatility = "Medium";

    setInsights({
      percentChange: percentChange.toFixed(2),
      trend,
      trendIcon,
      volatility,
      biggestSpike: (maxRate - minRate).toFixed(2),
      avgRate: avgRate.toFixed(2)
    });
  };

  const calculateExchange = () => {
    if (!calcAmount || isNaN(parseFloat(calcAmount))) return "0";
    const amount = parseFloat(calcAmount);
    
    if (calcDirection === "usd-to-lbp" && buyUsdRate) {
      return (amount * buyUsdRate).toFixed(2);
    }
    if (calcDirection === "lbp-to-usd" && sellUsdRate) {
      return (amount * sellUsdRate).toFixed(4);
    }
    return "Rate not available";
  };

  useEffect(() => {
    fetchRates();
  }, [fetchRates]);

  const formatNumber = (value) => {
    if (value === null || value === undefined || value === 0) return "N/A";
    if (typeof value === 'number' && value < 0.001) return value.toFixed(6);
    if (typeof value === 'number') return value.toFixed(2);
    return value;
  };

  return (
    <Box>
      <Typography variant="h4" gutterBottom>
        Exchange Rate Dashboard
      </Typography>

      {error && <ErrorDisplay error={error} errorType={errorType} onClose={clearError} />}

      <Grid container spacing={3}>
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Current Exchange Rates
                {ratesLoading && <CircularProgress size={20} sx={{ ml: 2 }} />}
              </Typography>
              <Typography variant="body1">
                <strong>USD → LBP:</strong> {formatNumber(buyUsdRate)}
              </Typography>
              <Typography variant="body1">
                <strong>LBP → USD:</strong> {formatNumber(sellUsdRate)}
              </Typography>
              <Typography variant="caption" color="textSecondary">
                Based on last 72 hours of transactions
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Currency Calculator
              </Typography>
              <TextField
                fullWidth
                label="Amount"
                type="number"
                value={calcAmount}
                onChange={(e) => setCalcAmount(e.target.value)}
                sx={{ mb: 2 }}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      {calcDirection === "usd-to-lbp" ? "$" : "LBP"}
                    </InputAdornment>
                  )
                }}
                error={calcAmount && parseFloat(calcAmount) <= 0}
                helperText={calcAmount && parseFloat(calcAmount) <= 0 ? "Amount must be positive" : ""}
              />
              <FormControl fullWidth sx={{ mb: 2 }}>
                <InputLabel>Direction</InputLabel>
                <Select
                  value={calcDirection}
                  label="Direction"
                  onChange={(e) => setCalcDirection(e.target.value)}
                >
                  <MenuItem value="usd-to-lbp">USD → LBP</MenuItem>
                  <MenuItem value="lbp-to-usd">LBP → USD</MenuItem>
                </Select>
              </FormControl>
              <Paper sx={{ p: 2, bgcolor: '#f5f5f5' }}>
                <Typography variant="h6">
                  Result: {calculateExchange()} {calcDirection === "usd-to-lbp" ? "LBP" : "USD"}
                </Typography>
              </Paper>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Analytics Date Range
              </Typography>
              <Grid container spacing={2} alignItems="center">
                <Grid item xs={12} sm={4}>
                  <TextField
                    fullWidth
                    label="From"
                    type="date"
                    InputLabelProps={{ shrink: true }}
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    inputProps={{ max: endDate }} 
                  />
                </Grid>
                <Grid item xs={12} sm={4}>
                  <TextField
                    fullWidth
                    label="To"
                    type="date"
                    InputLabelProps={{ shrink: true }}
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    inputProps={{ min: startDate }} 
                  />
                </Grid>
                <Grid item xs={12} sm={4}>
                  <Button
                    fullWidth
                    variant="contained"
                    onClick={fetchAnalytics}
                    startIcon={<Refresh />}
                    disabled={loading || !startDate || !endDate}
                  >
                    {loading ? <CircularProgress size={24} /> : "Load Analytics"}
                  </Button>
                </Grid>
              </Grid>
            </CardContent>
          </Card>
        </Grid>

        {analytics && (
          <Grid item xs={12} md={6}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Analytics
                </Typography>
                <TableContainer>
                  <Table size="small">
                    <TableBody>
                      <TableRow>
                        <TableCell>Max USD→LBP</TableCell>
                        <TableCell align="right">{formatNumber(analytics.max_usd_to_lbp_rate)}</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell>Min USD→LBP</TableCell>
                        <TableCell align="right">{formatNumber(analytics.min_usd_to_lbp_rate)}</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell>Avg USD→LBP</TableCell>
                        <TableCell align="right">{formatNumber(analytics.avg_usd_to_lbp_rate)}</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell>Max LBP→USD</TableCell>
                        <TableCell align="right">{formatNumber(analytics.max_lbp_to_usd_rate)}</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell>Min LBP→USD</TableCell>
                        <TableCell align="right">{formatNumber(analytics.min_lbp_to_usd_rate)}</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell>Avg LBP→USD</TableCell>
                        <TableCell align="right">{formatNumber(analytics.avg_lbp_to_usd_rate)}</TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </TableContainer>
              </CardContent>
            </Card>
          </Grid>
        )}

        {insights && (
          <Grid item xs={12} md={6}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Insights
                </Typography>
                <TableContainer>
                  <Table size="small">
                    <TableBody>
                      <TableRow>
                        <TableCell>Percentage Change</TableCell>
                        <TableCell align="right">{insights.percentChange}%</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell>Trend</TableCell>
                        <TableCell align="right">
                          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
                            {insights.trendIcon}
                            <Typography sx={{ ml: 1 }}>{insights.trend}</Typography>
                          </Box>
                        </TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell>Volatility</TableCell>
                        <TableCell align="right">{insights.volatility}</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell>Biggest Spike</TableCell>
                        <TableCell align="right">{insights.biggestSpike}</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell>Average Rate</TableCell>
                        <TableCell align="right">{insights.avgRate}</TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </TableContainer>
              </CardContent>
            </Card>
          </Grid>
        )}
      </Grid>
    </Box>
  );
}

function Graph({ userToken }) {
  const [history, setHistory] = useState([]);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [interval, setIntervalValue] = useState("daily");
  const [direction, setDirection] = useState("both");
  const [loading, setLoading] = useState(false);
  const { error, errorType, handleError, clearError } = useErrorHandler();

  const fetchHistory = useCallback(() => {
    if (!startDate || !endDate) {
      handleError({ message: "Please select both start and end dates" }, 400);
      return;
    }

    setLoading(true);
    clearError();

    fetch(`${SERVER_URL}/history`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(userToken && { Authorization: `Bearer ${userToken}` })
      },
      body: JSON.stringify({
        start_time: startDate,
        end_time: endDate,
        interval: interval
      })
    })
      .then(async res => {
        if (res.status === 429) throw { status: 429 };
        if (res.status === 400) throw { status: 400, message: "Invalid date range" };
        if (!res.ok) throw { status: res.status };
        const data = await res.json();
        if (data.length === 0) throw { status: 404, message: "No data for selected range" };
        return data;
      })
      .then(data => {
        setHistory(data);
        setLoading(false);
      })
      .catch(err => {
        if (err.status === 404) {
          setHistory([]);
        }
        handleError(err, err.status);
        setLoading(false);
      });
  }, [startDate, endDate, interval, userToken, handleError, clearError]);

  const getChartData = () => {
    if (direction === "usd-to-lbp") {
      return history.map(item => ({
        time: item.time,
        rate: item.avg_usd_to_lbp_rate
      }));
    } else if (direction === "lbp-to-usd") {
      return history.map(item => ({
        time: item.time,
        rate: item.avg_lbp_to_usd_rate
      }));
    }
    return history;
  };

  return (
    <Box>
      <Typography variant="h4" gutterBottom>
        Exchange Rate Graph
      </Typography>

      {error && <ErrorDisplay error={error} errorType={errorType} onClose={clearError} />}

      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Grid container spacing={2} alignItems="center">
            <Grid item xs={12} sm={3}>
              <TextField
                fullWidth
                label="Start Date"
                type="date"
                InputLabelProps={{ shrink: true }}
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </Grid>
            <Grid item xs={12} sm={3}>
              <TextField
                fullWidth
                label="End Date"
                type="date"
                InputLabelProps={{ shrink: true }}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </Grid>
            <Grid item xs={12} sm={2}>
              <FormControl fullWidth>
                <InputLabel>Interval</InputLabel>
                <Select
                  value={interval}
                  label="Interval"
                  onChange={(e) => setIntervalValue(e.target.value)}
                >
                  <MenuItem value="hourly">Hourly</MenuItem>
                  <MenuItem value="daily">Daily</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={2}>
              <FormControl fullWidth>
                <InputLabel>Direction</InputLabel>
                <Select
                  value={direction}
                  label="Direction"
                  onChange={(e) => setDirection(e.target.value)}
                >
                  <MenuItem value="both">Both</MenuItem>
                  <MenuItem value="usd-to-lbp">USD to LBP</MenuItem>
                  <MenuItem value="lbp-to-usd">LBP to USD</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={2}>
              <Button
                fullWidth
                variant="contained"
                onClick={fetchHistory}
                disabled={loading}
              >
                {loading ? <CircularProgress size={24} /> : "Load Data"}
              </Button>
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      {history.length === 0 && !loading && (
        <Alert severity="info">No data for selected range</Alert>
      )}

      {history.length > 0 && (
        <Card>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Exchange Rate History
            </Typography>
            <ResponsiveContainer width="100%" height={500}>
              <LineChart data={getChartData()}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="time" />
                <YAxis />
                <RechartsTooltip />
                <Legend />
                {direction === "both" ? (
                  <>
                    <Line
                      type="monotone"
                      dataKey="avg_usd_to_lbp_rate"
                      name="USD to LBP"
                      stroke="#1976d2"
                      dot={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="avg_lbp_to_usd_rate"
                      name="LBP to USD"
                      stroke="#dc004e"
                      dot={false}
                    />
                  </>
                ) : (
                  <Line
                    type="monotone"
                    dataKey="rate"
                    name={direction === "usd-to-lbp" ? "USD to LBP" : "LBP to USD"}
                    stroke="#1976d2"
                    dot={false}
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}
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
        usd_amount: Number(usdInput),
        lbp_amount: Number(lbpInput),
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
  const [myOffers, setMyOffers] = useState([]);
  const [trades, setTrades] = useState([]);
  const [usdAmount, setUsdAmount] = useState("");
  const [lbpAmount, setLbpAmount] = useState("");
  const [usdToLbp, setUsdToLbp] = useState(true);
  const [loading, setLoading] = useState(false);
  const [selectedTab, setSelectedTab] = useState(0);
  const [offerStatus, setOfferStatus] = useState({});
  const { error, errorType, handleError, clearError } = useErrorHandler();
  const { isRateLimited, cooldownTime, handleRateLimit } = useRateLimiting();

  const fetchOffers = useCallback(() => {
    fetch(`${SERVER_URL}/offers`)
      .then(res => res.json())
      .then(data => {
        setOffers(data);
        const statusMap = {};
        data.forEach(offer => {
          statusMap[offer.id] = offer.status;
        });
        setOfferStatus(statusMap);
      })
      .catch(err => handleError(err, err.status));
  }, [handleError]);

  const fetchMyTrades = useCallback(() => {
    if (!userToken) return;

    fetch(`${SERVER_URL}/trades`, {
      headers: {
        Authorization: `Bearer ${userToken}`
      }
    })
      .then(async res => {
        if (!res.ok) throw { status: res.status };
        return res.json();
      })
      .then(data => {
        console.log("Trades data from backend:", data);
        
        const tradesArray = Array.isArray(data) ? data : [];
        
        // The backend returns [trades1, trades2] where:
        // trades1 = trades where user is buyer
        // trades2 = trades where user is seller
        const buyerTrades = Array.isArray(tradesArray[0]) ? tradesArray[0] : [];
        const sellerTrades = Array.isArray(tradesArray[1]) ? tradesArray[1] : [];
        
        console.log("Buyer trades:", buyerTrades);
        console.log("Seller trades:", sellerTrades);
        
        const allTrades = [
          ...buyerTrades.map(trade => ({
            ...trade,
            role: 'buyer',
            id: trade?.id || `buyer-${Math.random()}`,
            usd_amount: trade?.usd_amount || 0,
            lbp_amount: trade?.lbp_amount || 0,
            buyer_id: trade?.buyer_id || null,
            seller_id: trade?.seller_id || null,
            completed_date: trade?.completed_date || null
          })),
          ...sellerTrades.map(trade => ({
            ...trade,
            role: 'seller',
            id: trade?.id || `seller-${Math.random()}`,
            usd_amount: trade?.usd_amount || 0,
            lbp_amount: trade?.lbp_amount || 0,
            buyer_id: trade?.buyer_id || null,
            seller_id: trade?.seller_id || null,
            completed_date: trade?.completed_date || null
          }))
        ];
        
        console.log("Processed trades:", allTrades);
        setTrades(allTrades);
      })
      .catch(err => handleError(err, err.status));
  }, [userToken, handleError]);

  useEffect(() => {
    fetchOffers();
    if (userToken) {
      fetchMyTrades();
    }
  }, [fetchOffers, fetchMyTrades, userToken]);

  const createOffer = () => {
    if (!userToken) {
      handleError({ message: "Please login to create offers" }, 401);
      return;
    }

    if (!usdAmount || !lbpAmount || parseFloat(usdAmount) <= 0 || parseFloat(lbpAmount) <= 0) {
      handleError({ message: "Amounts must be positive" }, 400);
      return;
    }

    if (isRateLimited) {
      handleError({ message: `Rate limited. Please wait ${cooldownTime} seconds` }, 429);
      return;
    }

    setLoading(true);
    clearError();

    fetch(`${SERVER_URL}/offer`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${userToken}`
      },
      body: JSON.stringify({
        usd_amount: parseFloat(usdAmount),
        lbp_amount: parseFloat(lbpAmount),
        usd_to_lbp: usdToLbp
      })
    })
      .then(async res => {
        if (res.status === 429) {
          handleRateLimit();
          throw { status: 429 };
        }
        if (res.status === 401) throw { status: 401 };
        if (res.status === 400) {
          const data = await res.json();
          throw { status: 400, message: data.error || "Invalid offer" };
        }
        if (!res.ok) throw { status: res.status };
        return res.json();
      })
      .then(() => {
        setUsdAmount("");
        setLbpAmount("");
        fetchOffers();
        setLoading(false);
      })
      .catch(err => {
        handleError(err, err.status);
        setLoading(false);
      });
  };

  const acceptOffer = (offerId) => {
    if (!userToken) {
      handleError({ message: "Please login to accept offers" }, 401);
      return;
    }

    if (isRateLimited) {
      handleError({ message: `Rate limited. Please wait ${cooldownTime} seconds` }, 429);
      return;
    }

    const offer = offers.find(o => o.id === offerId);
    if (offer && offer.offerer_id === jwtDecode(userToken).sub) {
      handleError({ message: "You cannot accept your own offer" }, 403);
      return;
    }

    setLoading(true);
    clearError();

    fetch(`${SERVER_URL}/offer/accept`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${userToken}`
      },
      body: JSON.stringify({ offer_id: offerId })
    })
      .then(async res => {
        if (res.status === 429) {
          handleRateLimit();
          throw { status: 429 };
        }
        if (res.status === 403) {
          const data = await res.json();
          throw { status: 403, message: data.error || "Cannot accept this offer" };
        }
        if (res.status === 400) {
          const data = await res.json();
          throw { status: 400, message: data.error || "Offer is no longer available" };
        }
        if (!res.ok) throw { status: res.status };
        return res.json();
      })
      .then(() => {
        fetchOffers();
        fetchMyTrades();
        setLoading(false);
      })
      .catch(err => {
        handleError(err, err.status);
        setLoading(false);
      });
  };

  const cancelOffer = (offerId) => {
    if (!userToken) return;

    if (isRateLimited) {
      handleError({ message: `Rate limited. Please wait ${cooldownTime} seconds` }, 429);
      return;
    }

    setLoading(true);
    clearError();

    fetch(`${SERVER_URL}/offer/cancel`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${userToken}`
      },
      body: JSON.stringify({ offer_id: offerId })
    })
      .then(async res => {
        if (res.status === 429) {
          handleRateLimit();
          throw { status: 429 };
        }
        if (res.status === 403) throw { status: 403 };
        if (res.status === 400) throw { status: 400 };
        if (!res.ok) throw { status: res.status };
        return res.json();
      })
      .then(() => {
        fetchOffers();
        setLoading(false);
      })
      .catch(err => {
        handleError(err, err.status);
        setLoading(false);
      });
  };

  const getStatusChip = (status) => {
    const statusConfig = {
      "OPEN": { color: "success", icon: <CheckCircle />, label: "OPEN" },
      "COMPLETED": { color: "info", icon: <Info />, label: "COMPLETED" },
      "CANCELED": { color: "error", icon: <Cancel />, label: "CANCELED" }
    };
    
    const config = statusConfig[status] || { color: "default", label: status || "UNKNOWN" };
    
    return (
      <Chip
        size="small"
        label={config.label}
        color={config.color}
        icon={config.icon}
      />
    );
  };

  const currentUserId = userToken ? jwtDecode(userToken).sub : null;

  const formatDate = (dateString) => {
    if (!dateString) return "Date not available";
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return "Invalid date";
      return date.toLocaleString();
    } catch (e) {
      return "Date error";
    }
  };

  const TradeHistoryTab = () => {
    if (trades.length === 0) {
      return (
        <Alert severity="info">
          No trade history found. Accept some offers to see your trades here.
        </Alert>
      );
    }

    return (
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>ID</TableCell>
              <TableCell>USD Amount</TableCell>
              <TableCell>LBP Amount</TableCell>
              <TableCell>Role</TableCell>
              <TableCell>Trade Partner</TableCell>
              <TableCell>Date</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {trades.map((trade) => (
              <TableRow key={trade.id}>
                <TableCell>{trade.id || 'N/A'}</TableCell>
                <TableCell>${trade.usd_amount?.toFixed(2) || '0.00'}</TableCell>
                <TableCell>{trade.lbp_amount?.toFixed(0) || '0'} LBP</TableCell>
                <TableCell>
                  <Chip
                    label={trade.role === 'buyer' ? 'Buyer' : 'Seller'}
                    color={trade.role === 'buyer' ? 'primary' : 'secondary'}
                    size="small"
                  />
                </TableCell>
                <TableCell>
                  {trade.role === 'buyer' 
                    ? `Seller ID: ${trade.seller_id || 'N/A'}`
                    : `Buyer ID: ${trade.buyer_id || 'N/A'}`
                  }
                </TableCell>
                <TableCell>{formatDate(trade.completed_date)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    );
  };

  return (
    <Box>
      <Typography variant="h4" gutterBottom>
        P2P Exchange Marketplace
      </Typography>

      {error && <ErrorDisplay error={error} errorType={errorType} onClose={clearError} />}

      <Tabs value={selectedTab} onChange={(e, v) => setSelectedTab(v)} sx={{ mb: 3 }}>
        <Tab label="Open Offers" />
        <Tab label="My Offers" />
        <Tab label="Trade History" />
        <Tab label="Create Offer" />
      </Tabs>

      {selectedTab === 0 && (
        <Card>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Open Offers
            </Typography>
            
            <DataGrid
              rows={offers.filter(o => o?.status === "OPEN")}
              columns={[
                { field: "id", headerName: "ID", width: 90 },
                { field: "usd_amount", headerName: "USD Amount", width: 120 },
                { field: "lbp_amount", headerName: "LBP Amount", width: 120 },
                { 
                  field: "usd_to_lbp", 
                  headerName: "Direction", 
                  width: 150,
                  renderCell: (params) => {
                    const isUSDtoLBP = params.value === true;
                    return (
                      <Chip
                        label={isUSDtoLBP ? "Sell USD for LBP" : "Sell LBP for USD"}
                        color={isUSDtoLBP ? "primary" : "secondary"}
                        size="small"
                      />
                    );
                  }
                },
                {
                  field: "status",
                  headerName: "Status",
                  width: 120,
                  renderCell: (params) => getStatusChip(params.value)
                },
                {
                  field: "offerer_id",
                  headerName: "Offered By",
                  width: 120,
                  valueGetter: (params) => `User ${params.value || 'Unknown'}`
                },
                {
                  field: "added_date",
                  headerName: "Posted",
                  width: 150,
                  valueGetter: (params) => {
                    return formatDate(params.value);
                  }
                },
                {
                  field: "actions",
                  headerName: "Actions",
                  width: 150,
                  renderCell: (params) => {
                    const isOwnOffer = params.row.offerer_id === currentUserId;
                    return (
                      <Button
                        variant="contained"
                        size="small"
                        onClick={() => acceptOffer(params.row.id)}
                        disabled={loading || isOwnOffer || params.row.status !== "OPEN" || isRateLimited}
                        title={isOwnOffer ? "Cannot accept your own offer" : ""}
                        color={isOwnOffer ? "inherit" : "primary"}
                      >
                        {isRateLimited ? `Wait ${cooldownTime}s` : "Accept"}
                      </Button>
                    );
                  }
                }
              ]}
              autoHeight
              pageSize={5}
            />
          </CardContent>
        </Card>
      )}

      {selectedTab === 1 && (
        <Card>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              My Offers
            </Typography>
            
            <DataGrid
              rows={offers.filter(o => o?.offerer_id === currentUserId)}
              columns={[
                { field: "id", headerName: "ID", width: 90 },
                { field: "usd_amount", headerName: "USD Amount", width: 120 },
                { field: "lbp_amount", headerName: "LBP Amount", width: 120 },
                { 
                  field: "usd_to_lbp", 
                  headerName: "Direction", 
                  width: 150,
                  renderCell: (params) => {
                    const isUSDtoLBP = params.value === true;
                    return (
                      <Chip
                        label={isUSDtoLBP ? "Sell USD" : "Sell LBP"}
                        color={isUSDtoLBP ? "primary" : "secondary"}
                        size="small"
                      />
                    );
                  }
                },
                {
                  field: "status",
                  headerName: "Status",
                  width: 120,
                  renderCell: (params) => getStatusChip(params.value)
                },
                {
                  field: "added_date",
                  headerName: "Posted",
                  width: 150,
                  valueGetter: (params) => {
                    return formatDate(params.value);
                  }
                },
                {
                  field: "actions",
                  headerName: "Actions",
                  width: 150,
                  renderCell: (params) => (
                    <Button
                      variant="outlined"
                      color="error"
                      size="small"
                      onClick={() => cancelOffer(params.row.id)}
                    >
                      {isRateLimited ? `Wait ${cooldownTime}s` : "Cancel"}
                    </Button>
                  )
                }
              ]}
              autoHeight
              pageSize={5}
            />
          </CardContent>
        </Card>
      )}

      {selectedTab === 2 && (
        <Card>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Trade History
            </Typography>
            <TradeHistoryTab />
          </CardContent>
        </Card>
      )}

      {selectedTab === 3 && (
        <Card>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Create New Offer
            </Typography>
            
            <Grid container spacing={2}>
              <Grid item xs={12} sm={4}>
                <TextField
                  fullWidth
                  label="USD Amount"
                  type="number"
                  value={usdAmount}
                  onChange={(e) => setUsdAmount(e.target.value)}
                  inputProps={{ min: "0.01", step: "0.01" }}
                />
              </Grid>
              <Grid item xs={12} sm={4}>
                <TextField
                  fullWidth
                  label="LBP Amount"
                  type="number"
                  value={lbpAmount}
                  onChange={(e) => setLbpAmount(e.target.value)}
                  inputProps={{ min: "1", step: "1" }}
                />
              </Grid>
              <Grid item xs={12} sm={2}>
                <FormControl fullWidth>
                  <InputLabel>Direction</InputLabel>
                  <Select
                    value={usdToLbp}
                    label="Direction"
                    onChange={(e) => setUsdToLbp(e.target.value === "true")}
                  >
                    <MenuItem value="true">Sell USD for LBP</MenuItem>
                    <MenuItem value="false">Sell LBP for USD</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={2}>
                <Button
                  fullWidth
                  variant="contained"
                  onClick={createOffer}
                  disabled={loading || isRateLimited}
                  sx={{ height: '56px' }}
                >
                  {loading ? <CircularProgress size={24} /> : 
                   isRateLimited ? `Wait ${cooldownTime}s` : "Create Offer"}
                </Button>
              </Grid>
            </Grid>
          </CardContent>
        </Card>
      )}
    </Box>
  );
}

function Alerts({ userToken }) {
  const [alerts, setAlerts] = useState([]);
  const [usdToLbp, setUsdToLbp] = useState(true);
  const [rate, setRate] = useState("");
  const [greaterThan, setGreaterThan] = useState(true);
  const [loading, setLoading] = useState(false);
  const [validationErrors, setValidationErrors] = useState({});
  const { error, errorType, handleError, clearError } = useErrorHandler();

  const fetchAlerts = useCallback(() => {
    if (!userToken) return;

    fetch(`${SERVER_URL}/alerts`, {
      headers: {
        Authorization: `Bearer ${userToken}`
      }
    })
      .then(res => res.json())
      .then(data => setAlerts(data))
      .catch(err => handleError(err, err.status));
  }, [userToken, handleError]);

  useEffect(() => {
    if (userToken) {
      fetchAlerts();
    }
  }, [fetchAlerts, userToken]);

  const validateForm = () => {
    const errors = {};
    if (!rate || parseFloat(rate) <= 0) {
      errors.rate = "Rate must be positive";
    }
    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const createAlert = () => {
    if (!userToken) {
      handleError({ message: "Please login to create alerts" }, 401);
      return;
    }

    if (!validateForm()) return;

    setLoading(true);
    clearError();

    fetch(`${SERVER_URL}/alert`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${userToken}`
      },
      body: JSON.stringify({
        usd_to_lbp: usdToLbp,
        exchange_rate: parseFloat(rate),
        greaterthan: greaterThan
      })
    })
      .then(async res => {
        if (res.status === 401) throw { status: 401 };
        if (res.status === 400) {
          const data = await res.json();
          throw { status: 400, message: data.error || "Invalid alert" };
        }
        if (!res.ok) throw { status: res.status };
        return res.json();
      })
      .then(() => {
        setRate("");
        setValidationErrors({});
        fetchAlerts();
        setLoading(false);
      })
      .catch(err => {
        handleError(err, err.status);
        setLoading(false);
      });
  };

  const deleteAlert = (id) => {
    if (!userToken) return;

    setLoading(true);

    fetch(`${SERVER_URL}/alert/delete`, {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${userToken}`
      },
      body: JSON.stringify({ alert_id: id })
    })
      .then(async res => {
        if (!res.ok) throw { status: res.status };
        fetchAlerts();
        setLoading(false);
      })
      .catch(err => {
        handleError(err, err.status);
        setLoading(false);
      });
  };

  return (
    <Box>
      <Typography variant="h4" gutterBottom>
        Exchange Rate Alerts
      </Typography>

      {error && <ErrorDisplay error={error} errorType={errorType} onClose={clearError} />}

      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            Create New Alert
          </Typography>
          
          <Grid container spacing={2}>
            <Grid item xs={12} sm={3}>
              <FormControl fullWidth>
                <InputLabel>Direction</InputLabel>
                <Select
                  value={usdToLbp}
                  label="Direction"
                  onChange={(e) => setUsdToLbp(e.target.value === "true")}
                >
                  <MenuItem value="true">USD → LBP</MenuItem>
                  <MenuItem value="false">LBP → USD</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={3}>
              <TextField
                fullWidth
                label="Rate"
                type="number"
                value={rate}
                onChange={(e) => setRate(e.target.value)}
                error={!!validationErrors.rate}
                helperText={validationErrors.rate}
              />
            </Grid>
            <Grid item xs={12} sm={3}>
              <FormControl fullWidth>
                <InputLabel>Condition</InputLabel>
                <Select
                  value={greaterThan}
                  label="Condition"
                  onChange={(e) => setGreaterThan(e.target.value === "true")}
                >
                  <MenuItem value="true">Greater Than</MenuItem>
                  <MenuItem value="false">Less Than</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={3}>
              <Button
                fullWidth
                variant="contained"
                onClick={createAlert}
                disabled={loading}
                sx={{ height: '56px' }}
              >
                {loading ? <CircularProgress size={24} /> : "Create Alert"}
              </Button>
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            My Active Alerts
          </Typography>
          
          <DataGrid
            rows={alerts}
            columns={[
              { field: "id", headerName: "ID", width: 90 },
              { 
                field: "usd_to_lbp", 
                headerName: "Direction", 
                width: 150,
                valueGetter: (params) => params.value ? "USD → LBP" : "LBP → USD"
              },
              { field: "rate", headerName: "Threshold", width: 150 },
              { 
                field: "greaterthan", 
                headerName: "Condition", 
                width: 150,
                valueGetter: (params) => params.value ? "Greater Than" : "Less Than"
              },
              {
                field: "triggered",
                headerName: "Status",
                width: 120,
                renderCell: (params) => (
                  <Chip
                    label={params.value ? "Triggered" : "Not triggered"}
                    color={params.value ? "warning" : "success"}
                    size="small"
                  />
                )
              },
              {
                field: "actions",
                headerName: "Actions",
                width: 120,
                renderCell: (params) => (
                  <IconButton
                    color="error"
                    onClick={() => deleteAlert(params.row.id)}
                    disabled={loading}
                  >
                    <Delete />
                  </IconButton>
                )
              }
            ]}
            autoHeight
          />
        </CardContent>
      </Card>
    </Box>
  );
}

function Watchlist({ userToken }) {
  const [watchlist, setWatchlist] = useState([]);
  const [threshold, setThreshold] = useState("");
  const [usdToLbp, setUsdToLbp] = useState(true);
  const [loading, setLoading] = useState(false);
  const [validationErrors, setValidationErrors] = useState({});
  const { error, errorType, handleError, clearError } = useErrorHandler();

  const fetchWatchlist = useCallback(() => {
    if (!userToken) return;

    fetch(`${SERVER_URL}/watchlist`, {
      headers: {
        Authorization: `Bearer ${userToken}`
      }
    })
      .then(res => res.json())
      .then(data => setWatchlist(data))
      .catch(err => handleError(err, err.status));
  }, [userToken, handleError]);

  useEffect(() => {
    if (userToken) {
      fetchWatchlist();
    }
  }, [fetchWatchlist, userToken]);

  const validateForm = () => {
    const errors = {};
    if (!threshold || parseFloat(threshold) <= 0) {
      errors.threshold = "Threshold must be positive";
    }

    const exists = watchlist.some(item => 
      Math.abs(item.threshold - parseFloat(threshold)) < 0.01 && 
      item.usd_to_lbp === usdToLbp
    );
    
    if (exists) {
      errors.duplicate = "This watchlist item already exists";
    }
    
    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const addToWatchlist = () => {
    if (!userToken) {
      handleError({ message: "Please login to manage watchlist" }, 401);
      return;
    }

    if (!validateForm()) return;

    setLoading(true);
    clearError();

    fetch(`${SERVER_URL}/watchlist`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${userToken}`
      },
      body: JSON.stringify({
        usd_to_lbp: usdToLbp,
        threshold: parseFloat(threshold)
      })
    })
      .then(async res => {
        if (res.status === 401) throw { status: 401 };
        if (res.status === 400) {
          const data = await res.json();
          throw { status: 400, message: data.error || "Invalid watchlist item" };
        }
        if (!res.ok) throw { status: res.status };
        return res.json();
      })
      .then(() => {
        setThreshold("");
        setValidationErrors({});
        fetchWatchlist();
        setLoading(false);
      })
      .catch(err => {
        handleError(err, err.status);
        setLoading(false);
      });
  };

  const removeFromWatchlist = (id) => {
    if (!userToken) return;

    setLoading(true);

    fetch(`${SERVER_URL}/watchlist`, {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${userToken}`
      },
      body: JSON.stringify({ watchlist_id: id })
    })
      .then(async res => {
        if (!res.ok) throw { status: res.status };
        fetchWatchlist();
        setLoading(false);
      })
      .catch(err => {
        handleError(err, err.status);
        setLoading(false);
      });
  };

  return (
    <Box>
      <Typography variant="h4" gutterBottom>
        Watchlist
      </Typography>

      {error && <ErrorDisplay error={error} errorType={errorType} onClose={clearError} />}

      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            Add to Watchlist
          </Typography>
          
          <Grid container spacing={2}>
            <Grid item xs={12} sm={4}>
              <TextField
                fullWidth
                label="Threshold"
                type="number"
                value={threshold}
                onChange={(e) => setThreshold(e.target.value)}
                error={!!validationErrors.threshold || !!validationErrors.duplicate}
                helperText={validationErrors.threshold || validationErrors.duplicate}
              />
            </Grid>
            <Grid item xs={12} sm={4}>
              <FormControl fullWidth>
                <InputLabel>Direction</InputLabel>
                <Select
                  value={usdToLbp}
                  label="Direction"
                  onChange={(e) => setUsdToLbp(e.target.value === "true")}
                >
                  <MenuItem value="true">USD → LBP</MenuItem>
                  <MenuItem value="false">LBP → USD</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={4}>
              <Button
                fullWidth
                variant="contained"
                onClick={addToWatchlist}
                disabled={loading}
                sx={{ height: '56px' }}
                startIcon={<Add />}
              >
                {loading ? <CircularProgress size={24} /> : "Add to Watchlist"}
              </Button>
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      <Grid container spacing={2}>
        {watchlist.map((item) => (
          <Grid item xs={12} sm={6} md={4} key={item.id}>
            <Card>
              <CardContent>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <Box>
                    <Typography color="textSecondary" gutterBottom>
                      {item.usd_to_lbp ? "USD → LBP" : "LBP → USD"}
                    </Typography>
                    <Typography variant="h5">
                      {item.threshold}
                    </Typography>
                  </Box>
                  <IconButton
                    color="error"
                    onClick={() => removeFromWatchlist(item.id)}
                    disabled={loading}
                  >
                    <Delete />
                  </IconButton>
                </Box>
              </CardContent>
            </Card>
          </Grid>
        ))}
        
        {watchlist.length === 0 && (
          <Grid item xs={12}>
            <Alert severity="info">
              Your watchlist is empty. Add some items to track exchange rates.
            </Alert>
          </Grid>
        )}
      </Grid>
    </Box>
  );
}

function ExportTransactions({ userToken }) {
  const [loading, setLoading] = useState(false);
  const { error, errorType, handleError, clearError } = useErrorHandler();

  const exportCSV = () => {
    if (!userToken) {
      handleError({ message: "Please login to export transactions" }, 401);
      return;
    }

    setLoading(true);
    clearError();

    fetch(`${SERVER_URL}/transactions/export`, {
      headers: {
        Authorization: `Bearer ${userToken}`
      }
    })
      .then(async res => {
        if (res.status === 401) {
          throw { status: 401, message: "Please login again" };
        }
        if (res.status === 429) {
          throw { status: 429 };
        }
        if (!res.ok) {
          throw { status: res.status };
        }
        return res.blob();
      })
      .then(blob => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `transactions_${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
        setLoading(false);
      })
      .catch(err => {
        handleError(err, err.status);
        setLoading(false);
      });
  };

  return (
    <Box>
      <Typography variant="h4" gutterBottom>
        Export Transactions
      </Typography>

      {error && <ErrorDisplay error={error} errorType={errorType} onClose={clearError} />}

      <Card>
        <CardContent>
          <Typography variant="body1" paragraph>
            Download your transaction history as a CSV file. The export includes all your transactions with details like amount, direction, and date.
          </Typography>
          
          <Button
            variant="contained"
            onClick={exportCSV}
            disabled={loading}
            startIcon={loading ? <CircularProgress size={20} /> : <GetApp />}
            size="large"
          >
            {loading ? "Exporting..." : "Export Transactions (CSV)"}
          </Button>
        </CardContent>
      </Card>
    </Box>
  );
}

function Notifications({ userToken }) {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(false);
  const { error, errorType, handleError, clearError } = useErrorHandler();

  const fetchNotifications = useCallback(() => {
    if (!userToken) return;

    fetch(`${SERVER_URL}/notifications`, {
      headers: {
        Authorization: `Bearer ${userToken}`
      }
    })
      .then(res => res.json())
      .then(data => setNotifications(data))
      .catch(err => handleError(err, err.status));
  }, [userToken, handleError]);

  useEffect(() => {
    if (userToken) {
      fetchNotifications();
      const interval = setInterval(fetchNotifications, 30000);
      return () => clearInterval(interval);
    }
  }, [fetchNotifications, userToken]);

  const markAsRead = (id) => {
    setLoading(true);

    fetch(`${SERVER_URL}/notification/read`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${userToken}`
      },
      body: JSON.stringify({ notif_id: id })
    })
      .then(res => {
        if (!res.ok) throw { status: res.status };
        fetchNotifications();
        setLoading(false);
      })
      .catch(err => {
        handleError(err, err.status);
        setLoading(false);
      });
  };

  const deleteNotification = (id) => {
    setLoading(true);

    fetch(`${SERVER_URL}/notification/delete`, {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${userToken}`
      },
      body: JSON.stringify({ notif_id: id })
    })
      .then(res => {
        if (!res.ok) throw { status: res.status };
        fetchNotifications();
        setLoading(false);
      })
      .catch(err => {
        handleError(err, err.status);
        setLoading(false);
      });
  };

  return (
    <Box>
      <Typography variant="h4" gutterBottom>
        Notifications
      </Typography>

      {error && <ErrorDisplay error={error} errorType={errorType} onClose={clearError} />}

      {notifications.length === 0 ? (
        <Alert severity="info">
          No notifications to display
        </Alert>
      ) : (
        notifications.map((notif) => (
          <Card 
            key={notif.id} 
            sx={{ 
              mb: 2,
              bgcolor: notif.read ? 'background.paper' : '#e3f2fd'
            }}
          >
            <CardContent>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <Box sx={{ flex: 1 }}>
                  <Typography variant="body1" gutterBottom>
                    {notif.message}
                  </Typography>
                  <Typography variant="caption" color="textSecondary">
                    {notif.created_at ? new Date(notif.created_at).toLocaleString() : 'Date not available'}
                  </Typography>
                </Box>
                <Box>
                  {!notif.read && (
                    <Button
                      size="small"
                      onClick={() => markAsRead(notif.id)}
                      disabled={loading}
                      sx={{ mr: 1 }}
                    >
                      Mark Read
                    </Button>
                  )}
                  <IconButton
                    size="small"
                    color="error"
                    onClick={() => deleteNotification(notif.id)}
                    disabled={loading}
                  >
                    <Delete />
                  </IconButton>
                </Box>
              </Box>
            </CardContent>
          </Card>
        ))
      )}
    </Box>
  );
}

function Preferences({ userToken, setPreferences }) {
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [interval, setIntervalValue] = useState("daily");
  const [loading, setLoading] = useState(false);
  const [fetchLoading, setFetchLoading] = useState(false);
  const [existingPreference, setExistingPreference] = useState(null);
  const { error, errorType, handleError, clearError } = useErrorHandler();

  const savePreferences = () => {
    if (!userToken) {
      handleError({ message: "Please login to save preferences" }, 401);
      return;
    }

    setLoading(true);
    clearError();

    const preferenceData = {
      interval: interval
    };
    
    if (startDate) {
      preferenceData.start_date = startDate;
    }
    if (endDate) {
      preferenceData.end_date = endDate;
    }

    console.log("Saving preferences:", preferenceData);

    const endpoint = existingPreference 
      ? `${SERVER_URL}/update-preference`
      : `${SERVER_URL}/preference`;

    fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${userToken}`
      },
      body: JSON.stringify(preferenceData)
    })
      .then(async res => {
        const responseText = await res.text();
        console.log("Response:", res.status, responseText);
        
        if (res.status === 429) throw { status: 429 };
        if (res.status === 401) throw { status: 401 };
        if (res.status === 403) throw { status: 403 };
        
        if (!res.ok) {
          let errorMsg = "Failed to save preferences";
          try {
            const errorData = JSON.parse(responseText);
            errorMsg = errorData.error || errorMsg;
          } catch (e) {
          }
          throw { status: res.status, message: errorMsg };
        }
        
        let data;
        try {
          data = JSON.parse(responseText);
        } catch (e) {
          data = { message: "Preferences saved" };
        }
        
        return data;
      })
      .then(data => {
        console.log("Preferences saved successfully:", data);
        setPreferences(data);
        setExistingPreference(data);
        alert(`Preferences ${existingPreference ? 'updated' : 'created'} successfully!`);
        setLoading(false);
      })
      .catch(err => {
        console.error("Error saving preferences:", err);
        handleError(err, err.status || 500);
        setLoading(false);
      });
  };

  if (fetchLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      <Typography variant="h4" gutterBottom>
        Preferences
      </Typography>

      {error && <ErrorDisplay error={error} errorType={errorType} onClose={clearError} />}

      <Card>
        <CardContent>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
            <Typography variant="h6">
              {existingPreference ? 'Update Your Preferences' : 'Set Your Preferences'}
            </Typography>
            {existingPreference && (
              <Chip 
                label="Preferences Exist" 
                color="success" 
                icon={<CheckCircle />}
              />
            )}
          </Box>

          <Grid container spacing={3}>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                type="date"
                label="Default Start Date"
                InputLabelProps={{ shrink: true }}
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                helperText="Leave empty to use system default"
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                type="date"
                label="Default End Date"
                InputLabelProps={{ shrink: true }}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                helperText="Leave empty to use current date"
                inputProps={{ min: startDate }}
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <FormControl fullWidth>
                <InputLabel>Default Graph Interval</InputLabel>
                <Select
                  value={interval}
                  label="Default Graph Interval"
                  onChange={(e) => setIntervalValue(e.target.value)}
                >
                  <MenuItem value="hourly">Hourly</MenuItem>
                  <MenuItem value="daily">Daily</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12}>
              <Button
                variant="contained"
                onClick={savePreferences}
                disabled={loading}
                startIcon={loading ? <CircularProgress size={20} /> : <Save />}
                size="large"
              >
                {loading ? "Saving..." : (existingPreference ? "Update Preferences" : "Save Preferences")}
              </Button>
            </Grid>
          </Grid>
        </CardContent>
      </Card>
    </Box>
  );
}

function AdminUserPreferences({ userToken, selectedUser, onClose, onRefresh }) {
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [interval, setIntervalValue] = useState("daily");
  const [loading, setLoading] = useState(false);
  const [hasPreferences, setHasPreferences] = useState(false);
  const { error, errorType, handleError, clearError } = useErrorHandler();

  // We'll assume no existing preferences since we can't fetch them
  // In a real app, you'd have an endpoint to fetch user preferences

  const savePreferences = () => {
    if (!selectedUser) return;

    setLoading(true);
    clearError();

    const preferenceData = {
      type: "create", // Always try create first
      feature: "preference",
      user_name: selectedUser.user_name,
      interval: interval
    };
    
    if (startDate) {
      preferenceData.start_date = startDate;
    }
    if (endDate) {
      preferenceData.end_date = endDate;
    }

    console.log("Admin saving user preferences:", preferenceData);

    fetch(`${SERVER_URL}/user/preferences`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${userToken}`
      },
      body: JSON.stringify(preferenceData)
    })
      .then(async res => {
        const responseText = await res.text();
        console.log("Response:", res.status, responseText);
        
        if (!res.ok) {
          // If create fails, try update
          if (res.status === 404 || res.status === 400) {
            console.log("Create failed, trying update...");
            const updateData = {
              ...preferenceData,
              type: "update"
            };
            
            return fetch(`${SERVER_URL}/user/preferences`, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${userToken}`
              },
              body: JSON.stringify(updateData)
            });
          }
          throw { status: res.status, message: responseText };
        }
        return res;
      })
      .then(async res => {
        if (!res.ok) {
          const text = await res.text();
          throw { status: res.status, message: text };
        }
        return res.json();
      })
      .then(data => {
        console.log("User preferences saved:", data);
        alert(`Preferences saved for ${selectedUser.user_name}`);
        setHasPreferences(true);
        setLoading(false);
        if (onRefresh) onRefresh();
        onClose(true);
      })
      .catch(err => {
        console.error("Error saving user preferences:", err);
        handleError(err, err.status || 500);
        setLoading(false);
      });
  };

  const deletePreferences = () => {
    if (!selectedUser) return;

    setLoading(true);
    clearError();

    fetch(`${SERVER_URL}/user/preferences`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${userToken}`
      },
      body: JSON.stringify({
        type: "delete",
        feature: "preference",
        user_name: selectedUser.user_name
      })
    })
      .then(async res => {
        if (!res.ok) throw { status: res.status };
        return res.json();
      })
      .then(() => {
        alert(`Preferences deleted for ${selectedUser.user_name}`);
        setHasPreferences(false);
        setStartDate("");
        setEndDate("");
        setIntervalValue("daily");
        setLoading(false);
        if (onRefresh) onRefresh();
      })
      .catch(err => {
        console.error("Error deleting user preferences:", err);
        handleError(err, err.status || 500);
        setLoading(false);
      });
  };

  return (
    <Box>
      <Typography variant="h6" gutterBottom>
        Manage Preferences for {selectedUser?.user_name}
      </Typography>

      {error && <ErrorDisplay error={error} errorType={errorType} onClose={clearError} />}

      <Grid container spacing={2} sx={{ mt: 1 }}>
        <Grid item xs={12} md={6}>
          <TextField
            fullWidth
            type="date"
            label="Start Date"
            InputLabelProps={{ shrink: true }}
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
        </Grid>
        <Grid item xs={12} md={6}>
          <TextField
            fullWidth
            type="date"
            label="End Date"
            InputLabelProps={{ shrink: true }}
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </Grid>
        <Grid item xs={12}>
          <FormControl fullWidth>
            <InputLabel>Graph Interval</InputLabel>
            <Select
              value={interval}
              label="Graph Interval"
              onChange={(e) => setIntervalValue(e.target.value)}
            >
              <MenuItem value="hourly">Hourly</MenuItem>
              <MenuItem value="daily">Daily</MenuItem>
            </Select>
          </FormControl>
        </Grid>
        
        <Grid item xs={12}>
          <Box sx={{ display: 'flex', gap: 2, justifyContent: 'flex-end' }}>
            <Button
              variant="contained"
              onClick={savePreferences}
              disabled={loading}
              startIcon={loading ? <CircularProgress size={20} /> : <Save />}
            >
              {loading ? "Saving..." : "Save Preferences"}
            </Button>
            <Button
              variant="outlined"
              color="error"
              onClick={deletePreferences}
              disabled={loading}
              startIcon={<Delete />}
            >
              Delete
            </Button>
            <Button
              variant="outlined"
              onClick={() => onClose()}
              disabled={loading}
            >
              Cancel
            </Button>
          </Box>
        </Grid>
      </Grid>
    </Box>
  );
}


function AdminUserAlerts({ userToken, selectedUser, onClose, onRefresh }) {
  const [alerts, setAlerts] = useState([]);
  const [usdToLbp, setUsdToLbp] = useState(true);
  const [rate, setRate] = useState("");
  const [greaterThan, setGreaterThan] = useState(true);
  const [loading, setLoading] = useState(false);
  const [fetchLoading, setFetchLoading] = useState(false);
  const { error, errorType, handleError, clearError } = useErrorHandler();

  // Fetch user's alerts - we'll use the regular alerts endpoint with admin token
  // This assumes the admin can see all alerts
  const fetchUserAlerts = useCallback(() => {
    if (!selectedUser) return;

    setFetchLoading(true);
    
    // Try to get user's alerts - we'll use a workaround
    // In a real app, you'd have an admin endpoint
    fetch(`${SERVER_URL}/alerts`, {
      headers: {
        Authorization: `Bearer ${userToken}`
      }
    })
      .then(async res => {
        if (!res.ok) throw { status: res.status };
        return res.json();
      })
      .then(data => {
        console.log("All alerts:", data);
        // Filter alerts for this user if we can identify them
        // This assumes alerts have a user_id field
        const userAlerts = Array.isArray(data) 
          ? data.filter(alert => alert.user_id === selectedUser.id)
          : [];
        setAlerts(userAlerts);
      })
      .catch(err => {
        console.error("Error fetching alerts:", err);
        if (err.status !== 404) {
          handleError(err, err.status);
        }
      })
      .finally(() => {
        setFetchLoading(false);
      });
  }, [selectedUser, userToken, handleError]);

  useEffect(() => {
    fetchUserAlerts();
  }, [fetchUserAlerts]);

  const createAlert = () => {
    if (!rate || parseFloat(rate) <= 0) {
      handleError({ message: "Please enter a valid rate" }, 400);
      return;
    }

    setLoading(true);
    clearError();

    // Use the admin endpoint
    fetch(`${SERVER_URL}/user/preferences`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${userToken}`
      },
      body: JSON.stringify({
        type: "create",
        feature: "alert",
        user_name: selectedUser.user_name,
        usd_to_lbp: usdToLbp,
        rate: parseFloat(rate),
        greaterthan: greaterThan
      })
    })
      .then(async res => {
        const responseText = await res.text();
        console.log("Create alert response:", res.status, responseText);
        
        if (!res.ok) throw { status: res.status, message: responseText };
        
        try {
          return JSON.parse(responseText);
        } catch (e) {
          return { success: true };
        }
      })
      .then(() => {
        setRate("");
        fetchUserAlerts();
        setLoading(false);
        alert("Alert created successfully");
        if (onRefresh) onRefresh();
      })
      .catch(err => {
        console.error("Error creating alert:", err);
        handleError(err, err.status || 500);
        setLoading(false);
      });
  };

  const deleteAlert = (alertId) => {
    if (!selectedUser) return;
    
    setLoading(true);

    // Use the delete alert endpoint
    fetch(`${SERVER_URL}/alert/delete`, {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${userToken}`
      },
      body: JSON.stringify({ alert_id: alertId })
    })
      .then(async res => {
        if (!res.ok) throw { status: res.status };
        return res.json();
      })
      .then(() => {
        fetchUserAlerts();
        setLoading(false);
        alert("Alert deleted successfully");
        if (onRefresh) onRefresh();
      })
      .catch(err => {
        console.error("Error deleting alert:", err);
        handleError(err, err.status || 500);
        setLoading(false);
      });
  };

  if (fetchLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', p: 3 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      <Typography variant="h6" gutterBottom>
        Manage Alerts for {selectedUser?.user_name}
      </Typography>

      {error && <ErrorDisplay error={error} errorType={errorType} onClose={clearError} />}

      <Grid container spacing={3}>
        {/* Alert Form */}
        <Grid item xs={12} md={5}>
          <Card variant="outlined">
            <CardContent>
              <Typography variant="subtitle1" gutterBottom>
                Create New Alert
              </Typography>
              
              <Grid container spacing={2}>
                <Grid item xs={12}>
                  <FormControl fullWidth>
                    <InputLabel>Direction</InputLabel>
                    <Select
                      value={usdToLbp}
                      label="Direction"
                      onChange={(e) => setUsdToLbp(e.target.value === "true")}
                    >
                      <MenuItem value="true">USD → LBP</MenuItem>
                      <MenuItem value="false">LBP → USD</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={12}>
                  <TextField
                    fullWidth
                    label="Rate Threshold"
                    type="number"
                    value={rate}
                    onChange={(e) => setRate(e.target.value)}
                    inputProps={{ step: "0.01", min: "0.01" }}
                  />
                </Grid>
                <Grid item xs={12}>
                  <FormControl fullWidth>
                    <InputLabel>Condition</InputLabel>
                    <Select
                      value={greaterThan}
                      label="Condition"
                      onChange={(e) => setGreaterThan(e.target.value === "true")}
                    >
                      <MenuItem value="true">Greater Than</MenuItem>
                      <MenuItem value="false">Less Than</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={12}>
                  <Button
                    fullWidth
                    variant="contained"
                    onClick={createAlert}
                    disabled={loading || !rate}
                    startIcon={loading ? <CircularProgress size={20} /> : <Add />}
                  >
                    {loading ? "Creating..." : "Create Alert"}
                  </Button>
                </Grid>
              </Grid>
            </CardContent>
          </Card>
        </Grid>

        {/* Alerts List */}
        <Grid item xs={12} md={7}>
          <Card variant="outlined">
            <CardContent>
              <Typography variant="subtitle1" gutterBottom>
                User's Alerts ({alerts.length})
              </Typography>
              
              {alerts.length === 0 ? (
                <Alert severity="info">No alerts configured for this user</Alert>
              ) : (
                <Box>
                  {alerts.map((alert) => (
                    <Paper
                      key={alert.id}
                      sx={{
                        p: 2,
                        mb: 2,
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        bgcolor: '#f8f9fa'
                      }}
                    >
                      <Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                          <Chip
                            size="small"
                            label={alert.usd_to_lbp ? "USD→LBP" : "LBP→USD"}
                            color={alert.usd_to_lbp ? "primary" : "secondary"}
                          />
                          <Typography variant="body2">
                            {alert.greaterthan ? '>' : '<'} {alert.rate}
                          </Typography>
                          <Chip
                            size="small"
                            label={alert.triggered ? "Triggered" : "Active"}
                            color={alert.triggered ? "warning" : "success"}
                          />
                        </Box>
                        <Typography variant="caption" color="textSecondary">
                          Created: {alert.created_at || alert.added_date 
                            ? new Date(alert.created_at || alert.added_date).toLocaleDateString() 
                            : 'Date not available'}
                        </Typography>
                      </Box>
                      <IconButton
                        color="error"
                        onClick={() => deleteAlert(alert.id)}
                        disabled={loading}
                      >
                        <Delete />
                      </IconButton>
                    </Paper>
                  ))}
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12}>
          <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Button
              variant="outlined"
              onClick={() => onClose()}
              disabled={loading}
            >
              Close
            </Button>
          </Box>
        </Grid>
      </Grid>
    </Box>
  );
}

function AdminPanel({ userToken, userRole }) {
  if (!userToken) {
    return (
      <Box sx={{ p: 4 }}>
        <Alert severity="warning">
          Please login to access admin panel
        </Alert>
      </Box>
    );
  }

  if (userRole !== "ADMIN") {
    return (
      <Box sx={{ p: 4 }}>
        <Alert severity="error">
          403 Forbidden - You don't have permission to access this area
        </Alert>
      </Box>
    );
  }

  return (
    <Box>
      <Typography variant="h4" gutterBottom>
        Admin Dashboard
      </Typography>

      <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 3 }}>
        <Tabs value={window.location.pathname.split('/').pop() || ''}>
          <Tab 
            label="Users" 
            value="users"
            component={Link} 
            to={`/${FULL_NAME}/admin/users`}
          />
          <Tab 
            label="Statistics" 
            value="stats"
            component={Link} 
            to={`/${FULL_NAME}/admin/stats`}
          />
          <Tab 
            label="Audit Logs" 
            value="logs"
            component={Link} 
            to={`/${FULL_NAME}/admin/logs`}
          />
          <Tab 
            label="Data Quality" 
            value="quality"
            component={Link} 
            to={`/${FULL_NAME}/admin/quality`}
          />
          <Tab 
            label="Backup/Restore" 
            value="backup"
            component={Link} 
            to={`/${FULL_NAME}/admin/backup`}
          />
        </Tabs>
      </Box>

      <Outlet />
    </Box>
  );
}

function AdminUsers({ userToken }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogType, setDialogType] = useState(null); // 'preferences' or 'alerts'
  const { error, errorType, handleError, clearError } = useErrorHandler();

  const fetchUsers = useCallback(() => {
    setLoading(true);

    fetch(`${SERVER_URL}/users`, {
      headers: {
        Authorization: `Bearer ${userToken}`
      }
    })
      .then(async res => {
        if (res.status === 403) throw { status: 403 };
        if (res.status === 401) throw { status: 401 };
        if (!res.ok) throw { status: res.status };
        return res.json();
      })
      .then(data => {
        setUsers(data);
        setLoading(false);
      })
      .catch(err => {
        handleError(err, err.status);
        setLoading(false);
      });
  }, [userToken, handleError]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const updateUserStatus = (userId, status) => {
    const user = users.find(u => u.id === userId);
    if (!user) return;

    fetch(`${SERVER_URL}/user/status`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${userToken}`
      },
      body: JSON.stringify({
        user_name: user.user_name,
        status: status
      })
    })
      .then(res => {
        if (!res.ok) throw { status: res.status };
        fetchUsers();
      })
      .catch(err => handleError(err, err.status));
  };

  const openPreferencesDialog = (user) => {
    setSelectedUser(user);
    setDialogType('preferences');
    setDialogOpen(true);
  };

  const openAlertsDialog = (user) => {
    setSelectedUser(user);
    setDialogType('alerts');
    setDialogOpen(true);
  };

  const handleDialogClose = (refresh = false) => {
    setDialogOpen(false);
    setSelectedUser(null);
    setDialogType(null);
    if (refresh) {
      fetchUsers();
    }
  };

  return (
    <Box>
      <Typography variant="h5" gutterBottom>
        User Management
      </Typography>

      {error && <ErrorDisplay error={error} errorType={errorType} onClose={clearError} />}

      <Card>
        <CardContent>
          <DataGrid
            rows={users}
            getRowId={(row) => row.user_name}
            loading={loading}
            columns={[
              { field: "id", headerName: "ID", width: 90 },
              { field: "user_name", headerName: "Username", width: 200 },
              { 
                field: "role", 
                headerName: "Role", 
                width: 120,
                renderCell: (params) => (
                  <Chip
                    label={params.value}
                    color={params.value === "ADMIN" ? "secondary" : "default"}
                    size="small"
                  />
                )
              },
              { 
                field: "status", 
                headerName: "Status", 
                width: 120,
                renderCell: (params) => {
                  const statusColors = {
                    "Active": "success",
                    "Suspended": "warning",
                    "Banned": "error"
                  };
                  return (
                    <Chip
                      label={params.value}
                      color={statusColors[params.value] || "default"}
                      size="small"
                    />
                  );
                }
              },
              {
                field: "preferences",
                headerName: "Preferences",
                width: 120,
                renderCell: (params) => (
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => openPreferencesDialog(params.row)}
                    startIcon={<Settings />}
                  >
                    Manage
                  </Button>
                )
              },
              {
                field: "alerts",
                headerName: "Alerts",
                width: 120,
                renderCell: (params) => (
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => openAlertsDialog(params.row)}
                    startIcon={<NotificationsActive />}
                  >
                    Manage
                  </Button>
                )
              },
              {
                field: "actions",
                headerName: "Status Actions",
                width: 200,
                renderCell: (params) => (
                  <Box>
                    <Button
                      size="small"
                      color="warning"
                      onClick={() => updateUserStatus(params.row.id, "Suspended")}
                      disabled={params.row.status === "Suspended"}
                      sx={{ mr: 1 }}
                    >
                      Suspend
                    </Button>
                    <Button
                      size="small"
                      color="error"
                      onClick={() => updateUserStatus(params.row.id, "Banned")}
                      disabled={params.row.status === "Banned"}
                    >
                      Ban
                    </Button>
                  </Box>
                )
              }
            ]}
            autoHeight
            pageSize={10}
          />
        </CardContent>
      </Card>

      <Dialog 
        open={dialogOpen && dialogType === 'preferences'} 
        onClose={() => handleDialogClose()}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>
          Manage Preferences - {selectedUser?.user_name}
        </DialogTitle>
        <DialogContent>
          <AdminUserPreferences
            userToken={userToken}
            selectedUser={selectedUser}
            onClose={handleDialogClose}
            onRefresh={fetchUsers}
          />
        </DialogContent>
      </Dialog>

      <Dialog 
        open={dialogOpen && dialogType === 'alerts'} 
        onClose={() => handleDialogClose()}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          Manage Alerts - {selectedUser?.user_name}
        </DialogTitle>
        <DialogContent>
          <AdminUserAlerts
            userToken={userToken}
            selectedUser={selectedUser}
            onClose={handleDialogClose}
            onRefresh={fetchUsers}
          />
        </DialogContent>
      </Dialog>
    </Box>
  );
}


function AdminStats({ userToken }) {
  const [stats, setStats] = useState({
    total_users: 0,
    total_transactions: 0,
    total_offers: 0,
    total_trades: 0
  });
  const [loading, setLoading] = useState(false);
  const { error, errorType, handleError, clearError } = useErrorHandler();

  useEffect(() => {
    setLoading(true);
    Promise.all([
      fetch(`${SERVER_URL}/users`, {
        headers: { Authorization: `Bearer ${userToken}` }
      }).then(res => res.json()),
      fetch(`${SERVER_URL}/transactions`, {
        headers: { Authorization: `Bearer ${userToken}` }
      }).then(res => res.json()),
      fetch(`${SERVER_URL}/admin/report/market`, {
        headers: { Authorization: `Bearer ${userToken}` }
      }).then(res => res.json())
    ])
      .then(([users, transactions, market]) => {
        setStats({
          total_users: users.length,
          total_transactions: transactions.length,
          total_offers: market.total || 0,
          total_trades: (market.accepted || 0) + (market.canceled || 0)
        });
        setLoading(false);
      })
      .catch(err => {
        handleError(err, err.status);
        setLoading(false);
      });
  }, [userToken, handleError]);

  return (
    <Box>
      <Typography variant="h5" gutterBottom>
        System Statistics
      </Typography>

      {error && <ErrorDisplay error={error} errorType={errorType} onClose={clearError} />}

      <Grid container spacing={3}>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Typography color="textSecondary" gutterBottom>
                Total Users
              </Typography>
              <Typography variant="h3">
                {loading ? <CircularProgress size={30} /> : stats.total_users}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Typography color="textSecondary" gutterBottom>
                Total Transactions
              </Typography>
              <Typography variant="h3">
                {loading ? <CircularProgress size={30} /> : stats.total_transactions}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Typography color="textSecondary" gutterBottom>
                Total Offers
              </Typography>
              <Typography variant="h3">
                {loading ? <CircularProgress size={30} /> : stats.total_offers}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Typography color="textSecondary" gutterBottom>
                Completed Trades
              </Typography>
              <Typography variant="h3">
                {loading ? <CircularProgress size={30} /> : stats.total_trades}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
}

function AdminLogs({ userToken }) {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const { error, errorType, handleError, clearError } = useErrorHandler();

  useEffect(() => {
    setLoading(true);

    fetch(`${SERVER_URL}/logs`, {
      headers: {
        Authorization: `Bearer ${userToken}`
      }
    })
      .then(res => res.json())
      .then(data => {
        setLogs(data);
        setLoading(false);
      })
      .catch(err => {
        handleError(err, err.status);
        setLoading(false);
      });
  }, [userToken, handleError]);

  return (
    <Box>
      <Typography variant="h5" gutterBottom>
        Audit Logs
      </Typography>

      {error && <ErrorDisplay error={error} errorType={errorType} onClose={clearError} />}

      <Card>
        <CardContent>
          <DataGrid
            rows={logs}
            loading={loading}
            columns={[
              { field: "id", headerName: "ID", width: 90 },
              { field: "user_id", headerName: "User ID", width: 120 },
              { field: "action", headerName: "Action", width: 400 },
              { 
                field: "added_date", 
                headerName: "Timestamp", 
                width: 200,
                valueGetter: (params) => new Date(params.value).toLocaleString()
              }
            ]}
            autoHeight
            pageSize={10}
          />
        </CardContent>
      </Card>
    </Box>
  );
}

function DataQuality({ userToken }) {
  const [outliers, setOutliers] = useState([]);
  const [sources, setSources] = useState([]);
  const [loading, setLoading] = useState(false);
  const { error, errorType, handleError, clearError } = useErrorHandler();

  useEffect(() => {
    setLoading(true);

    Promise.all([
      fetch(`${SERVER_URL}/outlier-rates`, {
        headers: { Authorization: `Bearer ${userToken}` }
      }).then(res => res.json()),
      fetch(`${SERVER_URL}/source-rates`, {
        headers: { Authorization: `Bearer ${userToken}` }
      }).then(res => res.json())
    ])
      .then(([outlierData, sourceData]) => {
        setOutliers(outlierData);
        setSources(sourceData.sources || []);
        setLoading(false);
      })
      .catch(err => {
        handleError(err, err.status);
        setLoading(false);
      });
  }, [userToken, handleError]);

  return (
    <Box>
      <Typography variant="h5" gutterBottom>
        Data Quality Monitor
      </Typography>

      {error && <ErrorDisplay error={error} errorType={errorType} onClose={clearError} />}

      <Grid container spacing={3}>
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Outlier Rates
              </Typography>
              {loading ? (
                <CircularProgress />
              ) : outliers.length === 0 ? (
                <Alert severity="success">No outliers detected</Alert>
              ) : (
                <DataGrid
                  rows={outliers}
                  columns={[
                    { field: "id", headerName: "ID", width: 90 },
                    { field: "usd_amount", headerName: "USD", width: 100 },
                    { field: "lbp_amount", headerName: "LBP", width: 100 },
                    { 
                      field: "usd_to_lbp", 
                      headerName: "Direction", 
                      width: 120,
                      valueGetter: (params) => params.value ? "USD→LBP" : "LBP→USD"
                    },
                    { field: "source", headerName: "Source", width: 120 }
                  ]}
                  autoHeight
                  pageSize={5}
                />
              )}
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Rate Sources
              </Typography>
              {loading ? (
                <CircularProgress />
              ) : (
                <TableContainer>
                  <Table>
                    <TableHead>
                      <TableRow>
                        <TableCell>User ID</TableCell>
                        <TableCell>Contribution Count</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {sources.map((source, index) => (
                        <TableRow key={index}>
                          <TableCell>{source}</TableCell>
                          <TableCell>
                            {outliers.filter(o => o.source === source).length}
                          </TableCell>
                        </TableRow>
                      ))}
                      {sources.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={2} align="center">
                            No source data available
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
}

function BackupRestore({ userToken }) {
  const [backups, setBackups] = useState([]);
  const [loading, setLoading] = useState(false);
  const [backupFile, setBackupFile] = useState("");
  const { error, errorType, handleError, clearError } = useErrorHandler();

  const fetchBackups = useCallback(() => {
    fetch(`${SERVER_URL}/admin/backup/status`, {
      headers: {
        Authorization: `Bearer ${userToken}`
      }
    })
      .then(res => res.json())
      .then(data => {
        setBackups(data.backups || []);
      })
      .catch(err => handleError(err, err.status));
  }, [userToken, handleError]);

  useEffect(() => {
    fetchBackups();
  }, [fetchBackups]);

  const createBackup = () => {
    setLoading(true);
    clearError();

    fetch(`${SERVER_URL}/admin/backup`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${userToken}`
      }
    })
      .then(res => {
        if (!res.ok) throw { status: res.status };
        return res.json();
      })
      .then(() => {
        fetchBackups();
        setLoading(false);
        alert("Backup created successfully");
      })
      .catch(err => {
        handleError(err, err.status);
        setLoading(false);
      });
  };

  const restoreBackup = () => {
    if (!backupFile) {
      alert("Please select a backup file");
      return;
    }

    setLoading(true);
    clearError();

    fetch(`${SERVER_URL}/admin/restore`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${userToken}`
      },
      body: JSON.stringify({ backup_file: backupFile })
    })
      .then(res => {
        if (!res.ok) throw { status: res.status };
        return res.json();
      })
      .then(() => {
        setLoading(false);
        alert("Restore initiated successfully");
      })
      .catch(err => {
        handleError(err, err.status);
        setLoading(false);
      });
  };

  return (
    <Box>
      <Typography variant="h5" gutterBottom>
        Backup & Restore
      </Typography>

      {error && <ErrorDisplay error={error} errorType={errorType} onClose={clearError} />}

      <Grid container spacing={3}>
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Create Backup
              </Typography>
              <Typography variant="body2" paragraph>
                Create a full system backup including all users, transactions, offers, and preferences.
              </Typography>
              <Button
                variant="contained"
                onClick={createBackup}
                disabled={loading}
                startIcon={loading ? <CircularProgress size={20} /> : <GetApp />}
              >
                {loading ? "Creating..." : "Create Backup"}
              </Button>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Restore from Backup
              </Typography>
              <FormControl fullWidth sx={{ mb: 2 }}>
                <InputLabel>Backup File</InputLabel>
                <Select
                  value={backupFile}
                  label="Backup File"
                  onChange={(e) => setBackupFile(e.target.value)}
                >
                  {backups.map((backup) => (
                    <MenuItem key={backup.filename} value={backup.filename}>
                      {backup.filename} ({new Date(backup.created).toLocaleString()})
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <Button
                variant="contained"
                onClick={restoreBackup}
                disabled={loading || !backupFile}
                startIcon={loading ? <CircularProgress size={20} /> : <Settings />}
              >
                {loading ? "Restoring..." : "Restore"}
              </Button>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Available Backups
              </Typography>
              <DataGrid
                rows={backups}
                getRowId={(row) => row.filename}
                columns={[
                  { field: "filename", headerName: "Filename", width: 400 },
                  { 
                    field: "created", 
                    headerName: "Created", 
                    width: 200,
                    valueGetter: (params) => new Date(params.value).toLocaleString()
                  },
                  { 
                    field: "size", 
                    headerName: "Size (bytes)", 
                    width: 150 
                  }
                ]}
                autoHeight
                pageSize={5}
              />
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
}

export default App;
