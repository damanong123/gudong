// API Helper
const API_BASE = '';

function formatMoney(amount) {
  return new Intl.NumberFormat('zh-CN', {
    style: 'currency',
    currency: 'CNY',
    maximumFractionDigits: 0
  }).format(amount);
}

function getToken() {
  return localStorage.getItem('auction_token');
}

function setToken(token) {
  localStorage.setItem('auction_token', token);
}

function clearToken() {
  localStorage.removeItem('auction_token');
}

async function apiRequest(endpoint, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers
  };
  
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  
  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers
  });
  
  const data = await response.json();
  
  if (!response.ok) {
    if (response.status === 401) {
      clearToken();
      if (window.location.pathname !== '/index.html' && window.location.pathname !== '/') {
        window.location.href = '/index.html';
      }
    }
    throw new Error(data.error || '请求失败');
  }
  
  return data;
}

// Category emojis
const CATEGORY_EMOJIS = {
  '古董': '🏺',
  '科技': '💻',
  '珠宝': '💎',
  '自然': '🦴',
  '收藏': '🎫'
};

// ===== Auth Page Logic =====
if (document.getElementById('login-form') || document.getElementById('register-form')) {
  if (getToken()) {
    window.location.href = '/lobby.html';
  }
  
  const tabBtns = document.querySelectorAll('.tab-btn');
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');
  const errorMessage = document.getElementById('auth-error');
  
  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      tabBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      
      if (btn.dataset.tab === 'login') {
        loginForm.classList.remove('hidden');
        registerForm.classList.add('hidden');
      } else {
        loginForm.classList.add('hidden');
        registerForm.classList.remove('hidden');
      }
      errorMessage.classList.add('hidden');
    });
  });
  
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorMessage.classList.add('hidden');
    
    const username = document.getElementById('login-username').value;
    const password = document.getElementById('login-password').value;
    
    try {
      const data = await apiRequest('/api/login', {
        method: 'POST',
        body: JSON.stringify({ username, password })
      });
      setToken(data.token);
      window.location.href = '/lobby.html';
    } catch (err) {
      errorMessage.textContent = err.message;
      errorMessage.classList.remove('hidden');
    }
  });
  
  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorMessage.classList.add('hidden');
    
    const username = document.getElementById('register-username').value;
    const password = document.getElementById('register-password').value;
    const confirm = document.getElementById('register-confirm').value;
    
    if (password !== confirm) {
      errorMessage.textContent = '两次输入的密码不一致';
      errorMessage.classList.remove('hidden');
      return;
    }
    
    try {
      const data = await apiRequest('/api/register', {
        method: 'POST',
        body: JSON.stringify({ username, password })
      });
      setToken(data.token);
      window.location.href = '/lobby.html';
    } catch (err) {
      errorMessage.textContent = err.message;
      errorMessage.classList.remove('hidden');
    }
  });
}

// ===== Lobby Page Logic =====
if (document.getElementById('start-game-btn')) {
  if (!getToken()) {
    window.location.href = '/index.html';
  }
  
  async function loadUserData() {
    try {
      const userData = await apiRequest('/api/user', { method: 'GET' });
      
      document.getElementById('username-display').textContent = userData.username;
      document.getElementById('funds-display').textContent = formatMoney(userData.funds);
      
      const profitEl = document.getElementById('profit-display');
      profitEl.textContent = (userData.profit >= 0 ? '+' : '') + formatMoney(userData.profit);
      profitEl.className = 'stat-value ' + (userData.profit >= 0 ? 'positive' : 'negative');
      
      document.getElementById('games-display').textContent = userData.gamesPlayed;
    } catch (err) {
      console.error('Failed to load user data:', err);
    }
  }
  
  loadUserData();
  
  document.getElementById('logout-btn').addEventListener('click', () => {
    clearToken();
    window.location.href = '/index.html';
  });
  
  document.getElementById('start-game-btn').addEventListener('click', async () => {
    try {
      const data = await apiRequest('/api/game/start', { method: 'POST' });
      localStorage.setItem('current_game', JSON.stringify(data));
      window.location.href = '/game.html';
    } catch (err) {
      alert('开始游戏失败: ' + err.message);
    }
  });
}

// ===== Game Page Logic =====
if (document.getElementById('bid-btn')) {
  if (!getToken()) {
    window.location.href = '/index.html';
  }
  
  let gameState = JSON.parse(localStorage.getItem('current_game'));
  let currentFunds = 0;
  let itemsWon = [];
  let lastResponse = null;
  
  const currentRoundEl = document.getElementById('current-round');
  const totalRoundsEl = document.getElementById('total-rounds');
  const progressFillEl = document.getElementById('progress-fill');
  const gameFundsEl = document.getElementById('game-funds-display');
  const itemEmojiEl = document.getElementById('item-emoji');
  const itemNameEl = document.getElementById('item-name');
  const itemCategoryEl = document.getElementById('item-category');
  const itemRarityEl = document.getElementById('item-rarity');
  const itemEstimateEl = document.getElementById('item-estimate');
  const hintsListEl = document.getElementById('hints-list');
  const currentBidEl = document.getElementById('current-bid-display');
  const bidInputEl = document.getElementById('bid-input');
  const biddersListEl = document.getElementById('bidders-list');
  const logContainerEl = document.getElementById('log-container');
  const errorMessageEl = document.getElementById('error-message');
  const resultModal = document.getElementById('result-modal');
  const resultTitle = document.getElementById('result-title');
  const resultContent = document.getElementById('result-content');
  const continueBtn = document.getElementById('continue-btn');
  const gameoverModal = document.getElementById('gameover-modal');
  const finalProfitEl = document.getElementById('final-profit');
  const finalItemsWonEl = document.getElementById('final-items-won');
  const itemsSummaryListEl = document.getElementById('items-summary-list');
  const backToLobbyBtn = document.getElementById('back-to-lobby-btn');
  
  async function loadUserFunds() {
    try {
      const userData = await apiRequest('/api/user', { method: 'GET' });
      currentFunds = userData.funds;
      gameFundsEl.textContent = formatMoney(currentFunds);
    } catch (err) {
      console.error('Failed to load funds:', err);
    }
  }
  
  function addLog(message, type = 'system') {
    const logEntry = document.createElement('p');
    logEntry.className = `log-entry ${type}`;
    logEntry.textContent = message;
    logContainerEl.appendChild(logEntry);
    logContainerEl.scrollTop = logContainerEl.scrollHeight;
  }
  
  function updateDisplay(item, round, totalRounds, currentPrice) {
    currentRoundEl.textContent = round;
    totalRoundsEl.textContent = totalRounds;
    progressFillEl.style.width = `${(round / totalRounds) * 100}%`;
    
    itemEmojiEl.textContent = CATEGORY_EMOJIS[item.category] || '📦';
    itemNameEl.textContent = item.name;
    itemCategoryEl.textContent = item.category;
    itemRarityEl.textContent = item.rarityStars;
    
    const lowEst = Math.floor(item.estimatedValue * 0.8);
    const highEst = Math.floor(item.estimatedValue * 1.2);
    itemEstimateEl.textContent = `${formatMoney(lowEst)} - ${formatMoney(highEst)}`;
    
    hintsListEl.innerHTML = '';
    item.hints.forEach(hint => {
      const li = document.createElement('li');
      li.textContent = hint;
      hintsListEl.appendChild(li);
    });
    
    currentBidEl.textContent = formatMoney(currentPrice);
    bidInputEl.value = '';
    bidInputEl.placeholder = `最低 ${formatMoney(currentPrice + 100000)}`;
  }
  
  function updateBidders(bidders) {
    biddersListEl.innerHTML = '';
    bidders.forEach(bidder => {
      const div = document.createElement('div');
      div.className = 'bidder-entry';
      div.innerHTML = `
        <div class="bidder-entry-name">${bidder.name}</div>
        <div class="bidder-entry-desc">${bidder.description}</div>
      `;
      biddersListEl.appendChild(div);
    });
  }
  
  function showResult(itemResult) {
    if (itemResult.won) {
      resultTitle.textContent = '🎉 竞拍成功！';
      resultContent.innerHTML = `
        <div class="result-item">
          <div class="result-item-name">${itemResult.name}</div>
          <div class="result-item-details">
            <div>
              <div>支付价格</div>
              <div>${formatMoney(itemResult.paidPrice)}</div>
            </div>
            <div>
              <div>真实价值</div>
              <div>${formatMoney(itemResult.actualValue)}</div>
            </div>
          </div>
          <div class="result-profit ${itemResult.profit >= 0 ? 'positive' : 'negative'}">
            ${itemResult.profitFormatted}
          </div>
        </div>
      `;
      itemsWon.push(itemResult);
    } else {
      resultTitle.textContent = '😔 竞拍结束';
      resultContent.innerHTML = `
        <div class="result-item">
          <div class="result-item-name">${itemResult.name}</div>
          <div class="result-item-details">
            <div>真实价值: ${formatMoney(itemResult.actualValue)}</div>
          </div>
          <p style="margin-top: 12px; color: var(--text-secondary);">
            ${itemResult.won === false ? '被其他人拍走或无人出价' : '您选择了放弃'}
          </p>
        </div>
      `;
    }
    resultModal.classList.remove('hidden');
  }
  
  function showGameOver(totalProfit) {
    finalProfitEl.textContent = (totalProfit >= 0 ? '+' : '') + formatMoney(totalProfit);
    finalProfitEl.className = 'final-value ' + (totalProfit >= 0 ? 'positive' : 'negative');
    finalItemsWonEl.textContent = itemsWon.length;
    
    itemsSummaryListEl.innerHTML = '';
    if (itemsWon.length === 0) {
      itemsSummaryListEl.innerHTML = '<p style="color: var(--text-muted); text-align: center; padding: 20px;">本局没有拍得任何物品</p>';
    } else {
      itemsWon.forEach(item => {
        const div = document.createElement('div');
        div.className = 'item-summary-entry';
        div.innerHTML = `
          <span class="item-summary-name">${item.name}</span>
          <span class="item-summary-profit ${item.profit >= 0 ? 'positive' : 'negative'}">
            ${item.profit >= 0 ? '+' : ''}${formatMoney(item.profit)}
          </span>
        `;
        itemsSummaryListEl.appendChild(div);
      });
    }
    
    gameoverModal.classList.remove('hidden');
    localStorage.removeItem('current_game');
  }
  
  async function initGame() {
    if (!gameState) {
      window.location.href = '/lobby.html';
      return;
    }
    await loadUserFunds();
    updateDisplay(
      gameState.currentItem,
      gameState.round,
      gameState.totalRounds,
      gameState.currentPrice
    );
    updateBidders(gameState.availableBidders);
    addLog(`第 ${gameState.round} 轮竞拍开始`, 'system');
    addLog(`拍品: ${gameState.currentItem.name}`, 'system');
  }
  
  // Quick bid buttons
  document.querySelectorAll('.quick-bid-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const increment = parseFloat(btn.dataset.increment);
      const currentPrice = gameState ? gameState.currentPrice : 0;
      const newBid = Math.floor(currentPrice * (1 + increment));
      bidInputEl.value = newBid;
    });
  });
  
  // Bid action
  async function handleBid() {
    errorMessageEl.classList.add('hidden');
    const bidAmount = parseInt(bidInputEl.value);
    
    if (!bidAmount || isNaN(bidAmount)) {
      errorMessageEl.textContent = '请输入有效的出价金额';
      errorMessageEl.classList.remove('hidden');
      return;
    }
    
    if (bidAmount <= gameState.currentPrice) {
      errorMessageEl.textContent = `出价必须高于当前价格 ${formatMoney(gameState.currentPrice)}`;
      errorMessageEl.classList.remove('hidden');
      return;
    }
    
    if (bidAmount > currentFunds) {
      errorMessageEl.textContent = '资金不足';
      errorMessageEl.classList.remove('hidden');
      return;
    }
    
    try {
      const response = await apiRequest('/api/game/bid', {
        method: 'POST',
        body: JSON.stringify({
          gameId: gameState.gameId,
          action: 'bid',
          bidAmount: bidAmount
        })
      });
      
      lastResponse = response;
      addLog(`您出价 ${formatMoney(bidAmount)}`, 'player');
      
      if (response.waitingForPlayer) {
        addLog(response.message);
        gameState.currentPrice = response.currentPrice;
        updateDisplay(
          gameState.currentItem,
          gameState.round,
          gameState.totalRounds,
          response.currentPrice
        );
        addLog('其他竞拍者加价了！', 'other');
      } else {
        if (response.itemResult) {
          showResult(response.itemResult);
        }
        await loadUserFunds();
      }
    } catch (err) {
      errorMessageEl.textContent = err.message;
      errorMessageEl.classList.remove('hidden');
    }
  }
  
  // Pass action
  async function handlePass() {
    errorMessageEl.classList.add('hidden');
    
    try {
      const response = await apiRequest('/api/game/bid', {
        method: 'POST',
        body: JSON.stringify({
          gameId: gameState.gameId,
          action: 'pass'
        })
      });
      
      lastResponse = response;
      addLog('您选择放弃竞拍', 'player');
      
      if (response.itemResult) {
        showResult(response.itemResult);
      }
      await loadUserFunds();
    } catch (err) {
      errorMessageEl.textContent = err.message;
      errorMessageEl.classList.remove('hidden');
    }
  }
  
  // Continue button
  async function handleContinue() {
    resultModal.classList.add('hidden');
    
    if (!lastResponse) {
      window.location.href = '/lobby.html';
      return;
    }
    
    if (lastResponse.gameOver) {
      try {
        const endResponse = await apiRequest('/api/game/end', {
          method: 'POST',
          body: JSON.stringify({ gameId: gameState.gameId })
        });
        showGameOver(endResponse.totalProfit);
      } catch (err) {
        console.error('Failed to end game:', err);
        window.location.href = '/lobby.html';
      }
    } else if (lastResponse.nextItem) {
      gameState.round = lastResponse.nextItem.round;
      gameState.currentItem = lastResponse.nextItem.item;
      gameState.currentPrice = lastResponse.nextItem.currentPrice;
      
      localStorage.setItem('current_game', JSON.stringify({
        ...gameState,
        currentItem: lastResponse.nextItem.item,
        round: lastResponse.nextItem.round,
        currentPrice: lastResponse.nextItem.currentPrice
      }));
      
      updateDisplay(
        lastResponse.nextItem.item,
        lastResponse.nextItem.round,
        gameState.totalRounds,
        lastResponse.nextItem.currentPrice
      );
      
      addLog(`\n第 ${lastResponse.nextItem.round} 轮竞拍开始`, 'system');
      addLog(`拍品: ${lastResponse.nextItem.item.name}`, 'system');
    } else {
      window.location.href = '/lobby.html';
    }
  }
  
  // Event listeners
  document.getElementById('bid-btn').addEventListener('click', handleBid);
  document.getElementById('pass-btn').addEventListener('click', handlePass);
  continueBtn.addEventListener('click', handleContinue);
  
  backToLobbyBtn.addEventListener('click', () => {
    window.location.href = '/lobby.html';
  });
  
  // Exit game button
  document.getElementById('exit-game-btn').addEventListener('click', async () => {
    if (confirm('确定要退出当前游戏吗？本局进度将不会保存。')) {
      try {
        await apiRequest('/api/game/end', {
          method: 'POST',
          body: JSON.stringify({ gameId: gameState.gameId })
        });
      } catch (err) {
        console.error('Failed to end game:', err);
      }
      localStorage.removeItem('current_game');
      window.location.href = '/lobby.html';
    }
  });
  
  // Initialize
  initGame();
}
