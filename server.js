const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const gameLogic = require('./gameLogic');

const app = express();
const PORT = 3000;
const DATA_DIR = path.join(__dirname, 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const GAMES_FILE = path.join(DATA_DIR, 'games.json');
const JWT_SECRET = 'auctioneer-game-secret-key-2024';

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

if (!fs.existsSync(USERS_FILE)) {
  fs.writeFileSync(USERS_FILE, JSON.stringify([]));
}

if (!fs.existsSync(GAMES_FILE)) {
  fs.writeFileSync(GAMES_FILE, JSON.stringify({}));
}

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Helper functions
function readUsers() {
  const data = fs.readFileSync(USERS_FILE, 'utf8');
  return JSON.parse(data);
}

function writeUsers(users) {
  fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2));
}

function readGames() {
  const data = fs.readFileSync(GAMES_FILE, 'utf8');
  return JSON.parse(data);
}

function writeGames(games) {
  fs.writeFileSync(GAMES_FILE, JSON.stringify(games, null, 2));
}

// Auth middleware
function authMiddleware(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) {
    return res.status(401).json({ error: '未授权访问' });
  }
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.userId = decoded.userId;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Token无效' });
  }
}

// Routes
app.post('/api/register', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: '用户名和密码不能为空' });
  }
  
  const users = readUsers();
  if (users.find(u => u.username === username)) {
    return res.status(400).json({ error: '用户名已存在' });
  }
  
  const hashedPassword = bcrypt.hashSync(password, 10);
  const newUser = {
    id: uuidv4(),
    username,
    password: hashedPassword,
    funds: 1000000000,
    profit: 0,
    gamesPlayed: 0,
    createdAt: new Date().toISOString()
  };
  
  users.push(newUser);
  writeUsers(users);
  
  const token = jwt.sign({ userId: newUser.id }, JWT_SECRET, { expiresIn: '24h' });
  res.json({ 
    token, 
    user: { 
      id: newUser.id, 
      username: newUser.username, 
      funds: newUser.funds, 
      profit: newUser.profit 
    } 
  });
});

app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: '用户名和密码不能为空' });
  }
  
  const users = readUsers();
  const user = users.find(u => u.username === username);
  
  if (!user || !bcrypt.compareSync(password, user.password)) {
    return res.status(401).json({ error: '用户名或密码错误' });
  }
  
  const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: '24h' });
  res.json({ 
    token, 
    user: { 
      id: user.id, 
      username: user.username, 
      funds: user.funds, 
      profit: user.profit 
    } 
  });
});

app.get('/api/user', authMiddleware, (req, res) => {
  const users = readUsers();
  const user = users.find(u => u.id === req.userId);
  if (!user) {
    return res.status(404).json({ error: '用户不存在' });
  }
  res.json({ 
    id: user.id, 
    username: user.username, 
    funds: user.funds, 
    profit: user.profit,
    gamesPlayed: user.gamesPlayed
  });
});

app.post('/api/game/start', authMiddleware, (req, res) => {
  const users = readUsers();
  const user = users.find(u => u.id === req.userId);
  if (!user) {
    return res.status(404).json({ error: '用户不存在' });
  }
  
  const gameState = gameLogic.createNewGame(user.id);
  const games = readGames();
  games[gameState.gameId] = gameState;
  writeGames(games);
  
  res.json({
    gameId: gameState.gameId,
    round: gameState.round,
    totalRounds: gameState.totalRounds,
    currentItem: gameLogic.getPublicItemInfo(gameState.currentItem),
    availableBidders: gameState.bidders.map(b => ({
      id: b.id,
      name: b.name,
      description: b.description
    }))
  });
});

app.post('/api/game/bid', authMiddleware, (req, res) => {
  const { gameId, action, bidAmount } = req.body;
  
  const games = readGames();
  const gameState = games[gameId];
  
  if (!gameState) {
    return res.status(404).json({ error: '游戏不存在' });
  }
  
  if (gameState.userId !== req.userId) {
    return res.status(403).json({ error: '无权访问此游戏' });
  }
  
  const users = readUsers();
  const user = users.find(u => u.id === req.userId);
  
  try {
    const result = gameLogic.processPlayerAction(gameState, user, action, bidAmount);
    games[gameId] = result.gameState;
    writeGames(games);
    
    // Update user funds if needed
    if (result.userUpdate) {
      const userIndex = users.findIndex(u => u.id === req.userId);
      users[userIndex] = result.userUpdate;
      writeUsers(users);
    }
    
    res.json(result.response);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/game/end', authMiddleware, (req, res) => {
  const { gameId } = req.body;
  
  const games = readGames();
  const gameState = games[gameId];
  
  if (!gameState) {
    return res.status(404).json({ error: '游戏不存在' });
  }
  
  if (gameState.userId !== req.userId) {
    return res.status(403).json({ error: '无权访问此游戏' });
  }
  
  // Calculate final stats
  const totalProfit = gameState.itemsWon.reduce((sum, item) => {
    return sum + (item.actualValue - item.paidPrice);
  }, 0);
  
  const users = readUsers();
  const userIndex = users.findIndex(u => u.id === req.userId);
  if (userIndex !== -1) {
    users[userIndex].gamesPlayed += 1;
    writeUsers(users);
  }
  
  // Clean up game
  delete games[gameId];
  writeGames(games);
  
  res.json({
    totalProfit,
    itemsWon: gameState.itemsWon.map(item => ({
      name: item.name,
      paidPrice: item.paidPrice,
      actualValue: item.actualValue,
      profit: item.actualValue - item.paidPrice
    })),
    finalFunds: users[userIndex]?.funds || 0
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`拍卖师游戏服务器运行在 http://localhost:${PORT}`);
});
