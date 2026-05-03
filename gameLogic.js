const { v4: uuidv4 } = require('uuid');

// Item templates
const ITEM_TEMPLATES = [
  { name: '青花瓷瓶', category: '古董', baseValue: 5000000, rarityRange: [1, 5] },
  { name: '宋瓷茶具', category: '古董', baseValue: 3000000, rarityRange: [1, 4] },
  { name: '清代字画', category: '古董', baseValue: 8000000, rarityRange: [2, 5] },
  { name: '神秘芯片', category: '科技', baseValue: 12000000, rarityRange: [3, 5] },
  { name: '外星矿石', category: '科技', baseValue: 20000000, rarityRange: [4, 5] },
  { name: '量子处理器', category: '科技', baseValue: 15000000, rarityRange: [3, 5] },
  { name: '皇家珠宝', category: '珠宝', baseValue: 25000000, rarityRange: [4, 5] },
  { name: '稀世钻石', category: '珠宝', baseValue: 50000000, rarityRange: [5, 5] },
  { name: '翡翠手镯', category: '珠宝', baseValue: 6000000, rarityRange: [2, 4] },
  { name: '古埃及雕像', category: '古董', baseValue: 35000000, rarityRange: [4, 5] },
  { name: '达芬奇手稿', category: '古董', baseValue: 80000000, rarityRange: [5, 5] },
  { name: '恐龙化石', category: '自然', baseValue: 18000000, rarityRange: [3, 5] },
  { name: '陨石碎片', category: '自然', baseValue: 22000000, rarityRange: [4, 5] },
  { name: '稀有邮票', category: '收藏', baseValue: 4000000, rarityRange: [2, 4] },
  { name: '复古手表', category: '收藏', baseValue: 10000000, rarityRange: [3, 5] },
];

// Bidder types
const BIDDER_TYPES = [
  {
    type: 'conservative',
    name: '保守收藏家',
    description: '举止优雅，对低价物品特别关注',
    personality: {
      priceThreshold: 0.5,
      rarityPreference: [1, 2, 3],
      aggressiveness: 0.3,
      maxBidMultiplier: 1.2
    }
  },
  {
    type: 'wealthy',
    name: '疯狂富豪',
    description: '出手阔绰，对稀有物品情有独钟',
    personality: {
      priceThreshold: 0.9,
      rarityPreference: [4, 5],
      aggressiveness: 0.8,
      maxBidMultiplier: 2.0
    }
  },
  {
    type: 'intelligence',
    name: '情报商人',
    description: '眼光独到，似乎总能辨别真品',
    personality: {
      priceThreshold: 0.7,
      rarityPreference: [3, 4, 5],
      aggressiveness: 0.5,
      maxBidMultiplier: 1.5,
      canDetectValue: true
    }
  }
];

// Helper functions
function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomFloat(min, max) {
  return Math.random() * (max - min) + min;
}

function formatMoney(amount) {
  return new Intl.NumberFormat('zh-CN', {
    style: 'currency',
    currency: 'CNY',
    maximumFractionDigits: 0
  }).format(amount);
}

// Generate hints based on item properties
function generateHints(item) {
  const hints = [];
  
  // Category hints
  const categoryHints = {
    '古董': ['这件物品看起来有些年头了', '表面似乎有岁月的痕迹', '工艺精湛，像是名家之作'],
    '科技': ['散发着微弱的蓝光', '来自某个神秘的实验室', '技术含量似乎很高'],
    '珠宝': ['在灯光下闪闪发光', '宝石的切工非常精细', '让人移不开目光'],
    '自然': ['来自遥远的地方', '大自然的鬼斧神工', '保存得非常完好'],
    '收藏': ['限量发行', '存世量稀少', '爱好者梦寐以求']
  };
  
  hints.push(categoryHints[item.category]?.[randomInt(0, 2)] || '一件神秘的物品');
  
  // Rarity hints (subtle)
  if (item.rarity >= 4) {
    hints.push('这件物品在拍卖会上并不常见');
  } else if (item.rarity <= 2) {
    hints.push('类似的物品市场上有一定存量');
  }
  
  // Value hints (very subtle)
  const valueRatio = item.actualValue / item.estimatedValue;
  if (valueRatio > 1.3) {
    hints.push('行家可能会对此感兴趣');
  } else if (valueRatio < 0.7) {
    hints.push('需要仔细辨别真伪');
  }
  
  // Market heat hints
  if (item.marketHeat > 0.7) {
    hints.push('最近这类物品热度不错');
  } else if (item.marketHeat < 0.3) {
    hints.push('近期市场表现平平');
  }
  
  return hints;
}

// Generate a random item
function generateItem() {
  const template = ITEM_TEMPLATES[randomInt(0, ITEM_TEMPLATES.length - 1)];
  const rarity = randomInt(template.rarityRange[0], template.rarityRange[1]);
  
  // Base value modified by rarity
  const rarityMultiplier = [0.5, 0.8, 1.2, 1.8, 2.5][rarity - 1];
  
  // Add some randomness
  const valueVariance = randomFloat(0.7, 1.3);
  const actualValue = Math.floor(template.baseValue * rarityMultiplier * valueVariance);
  
  // Estimated value is shown to player (less accurate)
  const estimateVariance = randomFloat(0.6, 1.4);
  const estimatedValue = Math.floor(actualValue * estimateVariance);
  
  // Market heat (0-1, affects bidder interest)
  const marketHeat = randomFloat(0.2, 1.0);
  
  return {
    id: uuidv4(),
    name: template.name,
    category: template.category,
    rarity,
    actualValue,
    estimatedValue,
    marketHeat,
    hints: [],
    startingPrice: Math.floor(estimatedValue * randomFloat(0.3, 0.5))
  };
}

// Generate bidders for a game
function generateBidders() {
  // Randomly select 1-2 bidders per game
  const numBidders = randomInt(1, 2);
  const shuffled = [...BIDDER_TYPES].sort(() => Math.random() - 0.5);
  
  return shuffled.slice(0, numBidders).map(bidder => ({
    ...bidder,
    id: uuidv4(),
    active: true
  }));
}

// Check if a bidder should bid
function shouldBidderBid(bidder, currentPrice, item) {
  const { personality } = bidder;
  
  // Check if price is within threshold
  const priceRatio = currentPrice / item.actualValue;
  if (priceRatio > personality.priceThreshold * personality.maxBidMultiplier) {
    return false;
  }
  
  // Check rarity preference
  if (!personality.rarityPreference.includes(item.rarity)) {
    // Reduced chance for non-preferred rarity
    if (Math.random() > 0.3) return false;
  }
  
  // Check market heat
  const heatFactor = item.marketHeat * 0.3 + 0.7;
  
  // Final decision
  const bidChance = personality.aggressiveness * heatFactor;
  return Math.random() < bidChance;
}

// Calculate bidder's bid amount
function calculateBidderBid(bidder, currentPrice, item) {
  const { personality } = bidder;
  
  // Intelligence bidder knows actual value
  let targetValue;
  if (personality.canDetectValue) {
    targetValue = item.actualValue;
  } else {
    targetValue = item.estimatedValue;
  }
  
  const maxBid = targetValue * personality.maxBidMultiplier;
  
  if (currentPrice >= maxBid) {
    return null; // Can't bid higher
  }
  
  // Calculate increment based on aggressiveness
  const minIncrement = Math.max(currentPrice * 0.05, 100000);
  const maxIncrement = Math.max(currentPrice * 0.2, 500000);
  
  const increment = randomInt(Math.floor(minIncrement), Math.floor(maxIncrement));
  const bidAmount = currentPrice + increment;
  
  if (bidAmount > maxBid) {
    // Bid max
    return Math.floor(maxBid);
  }
  
  return Math.floor(bidAmount);
}

// Public functions
function createNewGame(userId) {
  const numItems = randomInt(5, 8);
  const items = [];
  
  for (let i = 0; i < numItems; i++) {
    const item = generateItem();
    item.hints = generateHints(item);
    items.push(item);
  }
  
  const bidders = generateBidders();
  const firstItem = items[0];
  
  return {
    gameId: uuidv4(),
    userId,
    createdAt: new Date().toISOString(),
    totalRounds: items.length,
    round: 1,
    items,
    currentItemIndex: 0,
    currentItem: firstItem,
    currentPrice: firstItem.startingPrice,
    bidders,
    itemsWon: [],
    bidHistory: []
  };
}

function getPublicItemInfo(item) {
  return {
    id: item.id,
    name: item.name,
    category: item.category,
    estimatedValue: item.estimatedValue,
    startingPrice: item.startingPrice,
    hints: item.hints,
    rarityStars: '★'.repeat(item.rarity)
  };
}

function processPlayerAction(gameState, user, action, bidAmount) {
  const response = {};
  let userUpdate = null;
  
  const currentItem = gameState.currentItem;
  
  if (action === 'pass') {
    // Player passes
    response.message = '您选择放弃竞拍。';
    
    // Check if other bidders are interested
    const highestBidder = null;
    let highestBid = gameState.currentPrice;
    
    for (const bidder of gameState.bidders) {
      if (!bidder.active) continue;
      
      if (shouldBidderBid(bidder, gameState.currentPrice, currentItem)) {
        const bid = calculateBidderBid(bidder, gameState.currentPrice, currentItem);
        if (bid && bid > highestBid) {
          highestBid = bid;
        }
      }
    }
    
    if (highestBid > gameState.currentPrice) {
      // Someone else won
      response.message += ` 其他竞拍者以 ${formatMoney(highestBid)} 的价格拍下了 ${currentItem.name}。`;
      response.itemResult = {
        won: false,
        name: currentItem.name,
        actualValue: currentItem.actualValue
      };
    } else {
      // No one bid, item passes
      response.message += ` 没有人对 ${currentItem.name} 感兴趣。`;
      response.itemResult = {
        won: false,
        name: currentItem.name,
        actualValue: currentItem.actualValue
      };
    }
    
    // Move to next item
    gameState.currentItemIndex++;
    
  } else if (action === 'bid') {
    // Player bids
    if (!bidAmount || bidAmount <= gameState.currentPrice) {
      throw new Error('出价必须高于当前价格');
    }
    
    if (bidAmount > user.funds) {
      throw new Error('资金不足');
    }
    
    // Record player bid
    gameState.bidHistory.push({
      bidder: 'player',
      amount: bidAmount,
      timestamp: Date.now()
    });
    
    gameState.currentPrice = bidAmount;
    response.currentPrice = bidAmount;
    response.message = `您出价 ${formatMoney(bidAmount)}。`;
    
    // Check if other bidders will counter
    let someoneCountered = false;
    let highestCounterBid = bidAmount;
    
    for (const bidder of gameState.bidders) {
      if (!bidder.active) continue;
      
      if (shouldBidderBid(bidder, bidAmount, currentItem)) {
        const counterBid = calculateBidderBid(bidder, bidAmount, currentItem);
        if (counterBid && counterBid > highestCounterBid) {
          highestCounterBid = counterBid;
          someoneCountered = true;
          
          // Record bidder bid
          gameState.bidHistory.push({
            bidder: bidder.id,
            bidderName: bidder.name,
            amount: counterBid,
            timestamp: Date.now()
          });
        }
      }
    }
    
    if (someoneCountered) {
      // Someone counter-bid
      gameState.currentPrice = highestCounterBid;
      response.currentPrice = highestCounterBid;
      response.message += ` 有竞拍者加价到 ${formatMoney(highestCounterBid)}！`;
      response.waitingForPlayer = true;
    } else {
      // Player wins!
      response.message += ` 您以 ${formatMoney(bidAmount)} 的价格拍下了 ${currentItem.name}！`;
      
      // Reveal actual value
      const profit = currentItem.actualValue - bidAmount;
      response.itemResult = {
        won: true,
        name: currentItem.name,
        paidPrice: bidAmount,
        actualValue: currentItem.actualValue,
        profit: profit,
        profitFormatted: (profit >= 0 ? '+' : '') + formatMoney(profit)
      };
      
      // Update state
      gameState.itemsWon.push({
        ...currentItem,
        paidPrice: bidAmount
      });
      
      // Update user funds
      userUpdate = {
        ...user,
        funds: user.funds - bidAmount,
        profit: (user.profit || 0) + profit
      };
      
      // Move to next item
      gameState.currentItemIndex++;
    }
  }
  
  // Check if game is over or move to next item
  if (gameState.currentItemIndex >= gameState.items.length) {
    response.gameOver = true;
    response.message = '所有物品竞拍完毕！';
  } else if (!response.waitingForPlayer) {
    // Move to next item
    gameState.round++;
    gameState.currentItem = gameState.items[gameState.currentItemIndex];
    gameState.currentPrice = gameState.currentItem.startingPrice;
    
    response.nextItem = {
      round: gameState.round,
      item: getPublicItemInfo(gameState.currentItem),
      currentPrice: gameState.currentPrice
    };
  }
  
  return {
    gameState,
    userUpdate,
    response
  };
}

module.exports = {
  createNewGame,
  getPublicItemInfo,
  processPlayerAction,
  formatMoney
};
