// ============================================
// PROMETHEUS VOYAGE - ИГРА (ПОЛНАЯ ВЕРСИЯ)
// ============================================

var API_URL = 'http://localhost:8000/api';
var SOCKET_URL = 'http://localhost:8000';

var currentUser = null;
var socket = null;
var currentChatType = 'local';
var currentRoomId = null;
var currentRoomName = 'Loading...';
var messagesCache = { global: [], local: [] };
var isSocketConnected = false;
var allRooms = [];
var mentionTimeout = null;
var roomImages = {};
var rpgMode = false;
var stats = {
    warmth: 100,
    food: 100,
    water: 100,
    sleep: 100,
    hygiene: 100,
    money: 100
};
var statsInterval = null;
var isSleeping = false;
var mentionSuggestionsData = [];
var userAvatars = {};
var currentEvent = null;
var eventUpdateInterval = null;
var isTyping = false;
var typewriterTimeout = null;
// ============================================
// ВОЗРАСТ (от 1927 года)
// ============================================

function getAge(birthDate) {
    var voyageYear = 1927;
    var born = new Date(birthDate);
    var age = voyageYear - born.getFullYear();
    return age;
}

// ============================================
// ЗАГРУЗКА АВАТАРКИ ПОЛЬЗОВАТЕЛЯ
// ============================================

function loadUserAvatar(userId, callback) {
    if (userAvatars[userId]) {
        if (callback) callback(userAvatars[userId]);
        return;
    }
    
    fetch(API_URL + '/users/' + userId + '/avatar')
        .then(function(response) {
            if (response.ok) return response.json();
            return null;
        })
        .then(function(data) {
            if (data && data.avatar) {
                userAvatars[userId] = data.avatar;
            } else {
                userAvatars[userId] = null;
            }
            if (callback) callback(userAvatars[userId]);
        })
        .catch(function() {
            userAvatars[userId] = null;
            if (callback) callback(null);
        });
}

// ============================================
// ИНИЦИАЛИЗАЦИЯ
// ============================================

document.addEventListener('DOMContentLoaded', function() {
    console.log('🎮 Game loaded');
    
    var userData = sessionStorage.getItem('gameUser');
    if (!userData) {
        window.location.href = 'index.html';
        return;
    }
    
    currentUser = JSON.parse(userData);
    console.log('👤 Player:', currentUser.first_name, currentUser.last_name);
    
    loadGameState();
    
    // Команда для переключения комнат через консоль
    window.cl = function(roomId) {
        if (roomId === undefined || roomId === null) {
            console.log('❌ Usage: cl [room_id]');
            return;
        }
        var id = parseInt(roomId);
        if (isNaN(id)) {
            console.log('❌ Invalid room ID');
            return;
        }
        console.log('🔄 Teleporting to room:', id);
        switchRoom(id);
    };
    console.log('%c🔧 Console commands:', 'color: #d4af37; font-size: 14px;');
    console.log('%c  cl [room_id] — teleport to room by ID', 'color: #888;');
    
    loadAllRooms();
    loadUserRoom();
    connectSocket();
    
    updateClock();
    setInterval(updateClock, 1000);
    
    loadActiveEvents();
    startEventUpdates();
    var roomInfoBtn = document.getElementById('roomInfoBtn');
    if (roomInfoBtn) {
        roomInfoBtn.addEventListener('click', showRoomDescription);
    }
    
    // ============================================
    // ИНИЦИАЛИЗАЦИЯ ЧАТА — ПРОВЕРЯЕМ СУЩЕСТВОВАНИЕ ЭЛЕМЕНТОВ
    // ============================================
    
    var chatSend = document.getElementById('chatSend');
    if (chatSend) {
        chatSend.addEventListener('click', sendMessage);
    }
    
    var chatInput = document.getElementById('chatInput');
    if (chatInput) {
        chatInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') sendMessage();
        });
        chatInput.addEventListener('input', handleMentionInput);
        chatInput.addEventListener('blur', function() {
            setTimeout(function() {
                var el = document.getElementById('mentionSuggestions');
                if (el) el.style.display = 'none';
            }, 200);
        });
    }
    
    // Вкладки чата
    document.querySelectorAll('.chat-tab').forEach(function(tab) {
        tab.addEventListener('click', function() {
            document.querySelectorAll('.chat-tab').forEach(function(t) { t.classList.remove('active'); });
            this.classList.add('active');
            currentChatType = this.dataset.chat;
            switchChat(currentChatType);
        });
    });
    
    // Кнопка информации о комнате
    var roomInfoBtn = document.getElementById('roomInfoBtn');
    if (roomInfoBtn) {
        roomInfoBtn.addEventListener('click', showRoomDescription);
    }
    
    // Сон
    var sleepOverlay = document.getElementById('sleepOverlay');
    if (sleepOverlay) {
        sleepOverlay.addEventListener('click', wakeUp);
    }
    
    // ============================================
    // ЗАГРУЗКА ИВЕНТОВ
    // ============================================
    loadActiveEvents();
    startEventUpdates();
});

// ============================================
// ЗАГРУЗКА СОСТОЯНИЯ
// ============================================

function loadGameState() {
    var saved = localStorage.getItem('prometheus_stats');
    if (saved) {
        try {
            var parsed = JSON.parse(saved);
            stats = parsed;
        } catch(e) {}
    }
    var rpgSaved = localStorage.getItem('prometheus_rpg');
    if (rpgSaved === 'true') {
        rpgMode = true;
        var toggle = document.getElementById('rpgToggle');
        if (toggle) toggle.checked = true;
    }
    updateStatsDisplay();
    updateRpgButtons(); // Добавляем обновление кнопок
}

function saveGameState() {
    localStorage.setItem('prometheus_stats', JSON.stringify(stats));
    localStorage.setItem('prometheus_rpg', rpgMode ? 'true' : 'false');
}

// ============================================
// СТАТЫ
// ============================================

function startStatsUpdate() {
    if (statsInterval) clearInterval(statsInterval);
    statsInterval = setInterval(function() {
        if (isSleeping) return;
        if (!rpgMode) return;
        
        stats.warmth = Math.max(0, stats.warmth - 0.3);
        stats.food = Math.max(0, stats.food - 0.2);
        stats.water = Math.max(0, stats.water - 0.25);
        stats.sleep = Math.max(0, stats.sleep - 0.15);
        stats.hygiene = Math.max(0, stats.hygiene - 0.1);
        
        if (stats.food < 20) stats.warmth -= 0.2;
        if (stats.water < 20) stats.warmth -= 0.2;
        
        updateStatsDisplay();
        saveGameState();
    }, 10000);
}

function updateStatsDisplay() {
    var container = document.getElementById('gameStats');
    if (!container) return;
    
    var showStats = rpgMode ? [
        { icon: '🔥', label: 'Warmth', value: stats.warmth },
        { icon: '🍖', label: 'Food', value: stats.food },
        { icon: '💧', label: 'Water', value: stats.water },
        { icon: '💤', label: 'Sleep', value: stats.sleep },
        { icon: '🧼', label: 'Hygiene', value: stats.hygiene },
        { icon: '💰', label: 'Balance', value: stats.money, isMoney: true }
    ] : [
        { icon: '🔥', label: 'Warmth', value: stats.warmth },
        { icon: '💰', label: 'Balance', value: stats.money, isMoney: true }
    ];
    
    var html = '';
    showStats.forEach(function(stat) {
        var color = getStatColor(stat.value);
        
        if (stat.isMoney) {
            html += 
                '<div class="stat-item stat-money">' +
                    '<span class="stat-icon">' + stat.icon + '</span>' +
                    '<span class="stat-label">' + stat.label + '</span>' +
                    '<span class="stat-value-money">$' + Math.round(stat.value) + '</span>' +
                '</div>';
        } else {
            html += 
                '<div class="stat-item">' +
                    '<span class="stat-icon">' + stat.icon + '</span>' +
                    '<span class="stat-label">' + stat.label + '</span>' +
                    '<div class="stat-bar"><div class="stat-fill" style="width:' + stat.value + '%;background:' + color + ';"></div></div>' +
                    '<span class="stat-value">' + Math.round(stat.value) + '%</span>' +
                '</div>';
        }
    });
    container.innerHTML = html;
}

function getStatColor(value) {
    if (value >= 70) return '#4ade80';
    if (value >= 40) return '#fbbf24';
    if (value >= 20) return '#f59e0b';
    return '#ef4444';
}

// ============================================
// RPG MODE TOGGLE
// ============================================

function toggleRPG() {
    rpgMode = !rpgMode;
    var toggle = document.getElementById('rpgToggle');
    if (toggle) toggle.checked = rpgMode;
    saveGameState();
    updateStatsDisplay();
    updateRoomActions();
    updateRpgButtons(); // Добавляем обновление кнопок
}

// Добавьте эту функцию в game.js
function updateRpgButtons() {
    var rpgButtons = document.querySelectorAll('.rpg-action');
    rpgButtons.forEach(function(btn) {
        if (rpgMode) {
            btn.classList.remove('hidden');
        } else {
            btn.classList.add('hidden');
        }
    });
}

// ============================================
// ЕДА
// ============================================

function showFoodMenu() {
    var modal = document.getElementById('foodMenuModal');
    if (!modal) return;
    
    var body = document.getElementById('foodMenuBody');
    if (!body) return;
    
    body.innerHTML = 
        '<div class="food-item" onclick="eatFood(\'Steak\', 20, 10, 15)" style="cursor:pointer;">' +
            '<div class="food-info">' +
                '<div class="food-name">🥩 Steak</div>' +
                '<div class="food-desc">+20 Food, +10 Water, +15 Warmth</div>' +
            '</div>' +
            '<div class="food-price">$15</div>' +
        '</div>' +
        '<div class="food-item" onclick="eatFood(\'Soup\', 15, 20, 10)" style="cursor:pointer;">' +
            '<div class="food-info">' +
                '<div class="food-name">🍲 Soup</div>' +
                '<div class="food-desc">+15 Food, +20 Water, +10 Warmth</div>' +
            '</div>' +
            '<div class="food-price">$10</div>' +
        '</div>' +
        '<div class="food-item" onclick="eatFood(\'Bread\', 10, 8, 5)" style="cursor:pointer;">' +
            '<div class="food-info">' +
                '<div class="food-name">🍞 Bread & Water</div>' +
                '<div class="food-desc">+10 Food, +8 Water, +5 Warmth</div>' +
            '</div>' +
            '<div class="food-price">$5</div>' +
        '</div>' +
        '<div class="food-item" onclick="eatFood(\'Fruit\', 8, 15, 3)" style="cursor:pointer;">' +
            '<div class="food-info">' +
                '<div class="food-name">🍎 Fruit</div>' +
                '<div class="food-desc">+8 Food, +15 Water, +3 Warmth</div>' +
            '</div>' +
            '<div class="food-price">$7</div>' +
        '</div>';
    
    modal.style.display = 'flex';
}

function closeFoodMenu() {
    var modal = document.getElementById('foodMenuModal');
    if (modal) modal.style.display = 'none';
}

function eatFood(name, foodGain, waterGain, warmthGain) {
    if (!rpgMode) {
        alert('⚠️ RPG mode is disabled. Enable it in Settings.');
        return;
    }
    
    var price = 0;
    if (name === 'Steak') price = 15;
    else if (name === 'Soup') price = 10;
    else if (name === 'Bread') price = 5;
    else price = 10;
    
    if (stats.money < price) {
        alert('❌ Not enough money! You need $' + price + '.');
        return;
    }
    
    stats.money -= price;
    stats.food = Math.min(100, stats.food + foodGain);
    stats.water = Math.min(100, stats.water + waterGain);
    stats.warmth = Math.min(100, stats.warmth + warmthGain);
    
    updateStatsDisplay();
    saveGameState();
    closeFoodMenu();
    addSystemMessage('🍽️ You ate ' + name + '! (+' + foodGain + ' Food, +' + waterGain + ' Water, +' + warmthGain + ' Warmth)');
}

// ============================================
// ГИГИЕНА
// ============================================

function washUp() {
    if (!rpgMode) {
        alert('⚠️ RPG mode is disabled. Enable it in Settings.');
        return;
    }
    
    stats.hygiene = Math.min(100, stats.hygiene + 30);
    stats.warmth = Math.min(100, stats.warmth + 5);
    updateStatsDisplay();
    saveGameState();
    addSystemMessage('🧼 You washed up! Feeling fresh.');
}

// ============================================
// СОН
// ============================================

function startSleep() {
    if (!rpgMode) {
        alert('⚠️ RPG mode is disabled. Enable it in Settings.');
        return;
    }
    
    if (isSleeping) {
        addSystemMessage('💤 You are already sleeping...');
        return;
    }
    
    isSleeping = true;
    var overlay = document.getElementById('sleepOverlay');
    overlay.style.display = 'flex';
    overlay.style.opacity = '0';
    
    overlay.style.transition = 'opacity 1.5s ease';
    setTimeout(function() {
        overlay.style.opacity = '1';
    }, 100);
    
    var sleepInterval = setInterval(function() {
        if (!isSleeping) {
            clearInterval(sleepInterval);
            return;
        }
        stats.sleep = Math.min(100, stats.sleep + 2);
        updateStatsDisplay();
        saveGameState();
        
        var bar = document.getElementById('sleepBar');
        if (bar) bar.style.width = stats.sleep + '%';
        
        if (stats.sleep >= 100) {
            clearInterval(sleepInterval);
            addSystemMessage('💤 You are fully rested! Click to wake up.');
        }
    }, 1000);
    
    window._sleepInterval = sleepInterval;
    addSystemMessage('💤 Falling asleep... Click the screen to wake up.');
}

function wakeUp() {
    if (!isSleeping) return;
    
    isSleeping = false;
    var overlay = document.getElementById('sleepOverlay');
    
    overlay.style.transition = 'opacity 1.5s ease';
    overlay.style.opacity = '0';
    
    setTimeout(function() {
        overlay.style.display = 'none';
        if (window._sleepInterval) {
            clearInterval(window._sleepInterval);
            window._sleepInterval = null;
        }
        addSystemMessage('🌅 You woke up!');
    }, 1500);
}

// ============================================
// КОМНАТЫ
// ============================================

function loadAllRooms() {
    fetch(API_URL + '/rooms')
        .then(function(response) { return response.json(); })
        .then(function(rooms) {
            allRooms = rooms;
            console.log('🏠 Loaded', rooms.length, 'rooms');
            
            rooms.forEach(function(room) {
                console.log('  Room:', room.id, room.name, 'has_food:', room.has_food);
                loadRoomImage(room.id);
            });
            
            updateRoomActions();
        })
        .catch(function(error) {
            console.error('Error loading rooms:', error);
        });
}

function loadRoomImage(roomId) {
    fetch(API_URL + '/rooms/' + roomId + '/image')
        .then(function(response) {
            if (response.ok) return response.json();
            return null;
        })
        .then(function(data) {
            if (data && data.image) {
                roomImages[roomId] = data.image;
                updateRoomImage(roomId, data.image);
            }
        })
        .catch(function() {});
}

function updateRoomImage(roomId, imageData) {
    if (roomId === currentRoomId) {
        var container = document.getElementById('locationImage');
        if (container) {
            container.innerHTML = '<img src="' + imageData + '" alt="Room" class="location-image-img">';
        }
    }
}

function loadUserRoom() {
    fetch(API_URL + '/users/' + currentUser.id + '/room')
        .then(function(response) { return response.json(); })
        .then(function(data) {
            currentRoomId = data.room_id || 1;
            currentRoomName = data.room_name || 'First Class Grand Salon';
            console.log('🏠 Current room:', currentRoomId, currentRoomName);
            updateUI();
        })
        .catch(function(error) {
            console.error('❌ Error loading room:', error);
            currentRoomId = 1;
            currentRoomName = 'First Class Grand Salon';
            updateUI();
        });
}

function updateUI() {
    var nameEl = document.getElementById('roomNameDisplay');
    if (nameEl) nameEl.textContent = currentRoomName || 'Loading...';
    
    var iconEl = document.getElementById('roomIcon');
    if (iconEl) {
        var room = allRooms.find(function(r) { return r.id === currentRoomId; });
        if (room && room.is_cabin) {
            iconEl.textContent = '🛏️';
        } else {
            iconEl.textContent = '🛋️';
        }
    }
    
    if (currentRoomId) {
        loadRoomDescription(currentRoomId);
        loadRoomImageForCurrent();
        updateRoomActions();
    }
}

function loadRoomImageForCurrent() {
    if (roomImages[currentRoomId]) {
        var container = document.getElementById('locationImage');
        if (container) {
            container.innerHTML = '<img src="' + roomImages[currentRoomId] + '" alt="Room" class="location-image-img">';
        }
    } else {
        loadRoomImage(currentRoomId);
    }
}

function loadRoomDescription(roomId) {
    fetch(API_URL + '/rooms/' + roomId)
        .then(function(response) { return response.json(); })
        .then(function(room) {
            var descEl = document.getElementById('roomDescription');
            if (descEl) descEl.textContent = room.description || 'No description available';
            
            var iconEl = document.getElementById('roomIcon');
            if (iconEl) iconEl.textContent = room.is_cabin ? '🛏️' : '🛋️';
        })
        .catch(function(error) {
            console.error('Error loading room description:', error);
        });
}

function updateRoomActions() {
    var container = document.getElementById('roomActions');
    if (!container) return;
    
    var room = allRooms.find(function(r) { return r.id === currentRoomId; });
    if (!room) {
        container.innerHTML = '<span style="color:var(--color-text-dim);font-size:0.7rem;">Room not found</span>';
        return;
    }
    
    var html = '';
    
    if (room.has_food && rpgMode) {
        html += '<button class="action-btn-small" onclick="showFoodMenu()">🍽️ Eat</button>';
    }
    if (room.has_sleep && rpgMode) {
        html += '<button class="action-btn-small" onclick="startSleep()">💤 Sleep</button>';
    }
    if (room.has_hygiene && rpgMode) {
        html += '<button class="action-btn-small" onclick="washUp()">🧼 Wash</button>';
    }
    
    if (html === '') {
        if (!rpgMode) {
            html = '<span style="color:var(--color-text-dim);font-size:0.7rem;">🔒 Enable RPG Mode in Settings</span>';
        } else {
            html = '<span style="color:var(--color-text-dim);font-size:0.7rem;">📭 No services available</span>';
        }
    }
    
    container.innerHTML = html;
}

// ============================================
// ОПИСАНИЕ КОМНАТЫ
// ============================================

function showRoomDescription() {
    var modal = document.getElementById('roomInfoModal');
    var body = document.getElementById('roomInfoBody');
    if (!modal || !body) return;
    
    body.innerHTML = '<div style="text-align:center;padding:20px;color:var(--ink-pale);">⏳ Loading...</div>';
    modal.style.display = 'flex';
    
    fetch(API_URL + '/rooms/' + currentRoomId)
        .then(function(response) { return response.json(); })
        .then(function(room) {
            var icon = room.is_cabin ? '🛏️' : '🛋️';
            var tag = room.is_cabin ? '🚪 Cabin' : '🏠 Common Room';
            var classLabel = room.class_access ? getClassLabel(room.class_access) : 'All Classes';
            
            var actions = [];
            if (room.has_food) actions.push('🍽️ Food');
            if (room.has_sleep) actions.push('💤 Sleep');
            if (room.has_hygiene) actions.push('🧼 Hygiene');
            var actionsText = actions.length > 0 ? actions.join(' · ') : 'No services';
            
            body.innerHTML = 
                '<div class="room-info-icon">' + icon + '</div>' +
                '<div class="room-info-name">' + room.name + '</div>' +
                '<div class="room-info-description">' + (room.description || 'No description available') + '</div>' +
                '<div class="room-info-meta">' +
                    '<span class="room-info-tag">' + tag + '</span>' +
                    '<span class="room-info-class">' + classLabel + '</span>' +
                '</div>' +
                '<div class="room-info-services">🛠️ ' + actionsText + '</div>';
        })
        .catch(function(error) {
            console.error('Error loading room info:', error);
            body.innerHTML = '<div style="text-align:center;padding:20px;color:#b54a30;">❌ Failed to load room information</div>';
        });
}

function closeRoomInfo() {
    var modal = document.getElementById('roomInfoModal');
    if (modal) modal.style.display = 'none';
}

// ============================================
// ВРЕМЯ
// ============================================

function updateClock() {
    var now = new Date();
    var mskHours = now.getUTCHours() + 3;
    if (mskHours >= 24) mskHours -= 24;
    var mskMinutes = now.getUTCMinutes();
    var mskDay = now.getUTCDate();
    var mskMonth = now.getUTCMonth() + 1;
    var mskYear = now.getUTCFullYear();
    
    var timeStr = String(mskHours).padStart(2, '0') + ':' + String(mskMinutes).padStart(2, '0');
    var monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    var dateStr = mskDay + ' ' + monthNames[mskMonth - 1] + ' ' + mskYear;
    
    // Обновляем время и дату в газете
    var timeEl = document.getElementById('gameTime');
    var dateEl = document.getElementById('gameDate');
    if (timeEl) timeEl.textContent = '🕐 ' + timeStr + ' MSK';
    if (dateEl) dateEl.textContent = dateStr;
}

// ============================================
// ЧАТЫ
// ============================================

function switchChat(type) {
    console.log('🔄 Switching chat:', type);
    var container = document.getElementById('chatMessages');
    if (!container) return;
    
    if (type === 'global') {
        renderMessages(messagesCache.global || []);
    } else {
        var localMsgs = (messagesCache.local || []).filter(function(msg) {
            return msg.room_id === currentRoomId;
        });
        renderMessages(localMsgs);
    }
}

// ============================================
// WEBSOCKET
// ============================================

function connectSocket() {
    if (isSocketConnected) return;
    
    console.log('🔌 Connecting to Socket.IO...');
    
    socket = io(SOCKET_URL, {
        auth: { user_id: currentUser.id },
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionAttempts: 10,
        reconnectionDelay: 1000,
        timeout: 10000
    });
    
    socket.on('connect', function() {
        console.log('✅ WebSocket connected!');
        isSocketConnected = true;
        addSystemMessage('Connected to server');
    });
    
    socket.on('disconnect', function() {
        console.log('❌ WebSocket disconnected');
        isSocketConnected = false;
        addSystemMessage('Connection lost');
    });
    
    socket.on('connect_error', function(error) {
        console.error('❌ Connection error:', error);
        addSystemMessage('Connection error: ' + error.message);
    });
    
    socket.on('connected', function(data) {
        console.log('✅ Connected:', data);
        if (data && data.room_id) {
            currentRoomId = data.room_id;
            currentRoomName = data.room_name || 'First Class Grand Salon';
            updateUI();
            addSystemMessage('You are in ' + currentRoomName);
        }
    });
    
    socket.on('room_joined', function(data) {
        console.log('🏠 Joined room:', data);
        if (data && data.room_id) {
            currentRoomId = data.room_id;
            currentRoomName = data.room_name || 'First Class Grand Salon';
            updateUI();
            addSystemMessage('You entered ' + currentRoomName);
        }
    });
    
    socket.on('online_users', function(data) {
        console.log('👥 Online users received:', data);
        if (data && data.users) {
            updateOnlinePlayers(data.users);
        }
    });
    
    socket.on('new_message', function(data) {
        console.log('📩 New message received:', data);
        
        if (data.message_type === 'global') {
            messagesCache.global.push(data);
            if (data.room_id === currentRoomId) {
                messagesCache.local.push(data);
            }
        } else if (data.message_type === 'local') {
            messagesCache.local.push(data);
            messagesCache.global.push(data);
        }
        
        var shouldDisplay = false;
        if (currentChatType === 'global') {
            shouldDisplay = true;
        } else if (currentChatType === 'local') {
            shouldDisplay = data.room_id === currentRoomId;
        }
        
        if (shouldDisplay) {
            console.log('📩 Displaying message:', data);
            displayMessage(data);
        }
    });
    
    socket.on('error', function(data) {
        console.error('❌ Error:', data);
        addSystemMessage('Error: ' + (data.message || 'Unknown'));
    });
}

// ============================================
// ОНЛАЙН-ИГРОКИ
// ============================================

function updateOnlinePlayers(users) {
    var container = document.getElementById('playerList');
    if (!container) return;
    
    var roomUsers = users.filter(function(u) { return u.room_id === currentRoomId; });
    
    var countEl = document.getElementById('playerCount');
    if (countEl) countEl.textContent = '👥 ' + roomUsers.length;
    
    if (roomUsers.length === 0) {
        container.innerHTML = '<div class="empty-players">👤 No one here</div>';
        return;
    }
    
    var html = '';
    roomUsers.forEach(function(u) {
        loadUserAvatar(u.id, function(avatarData) {
            var avatarEl = document.querySelector('.player-avatar[data-user-id="' + u.id + '"] .player-avatar-main');
            if (avatarEl && avatarData) {
                avatarEl.innerHTML = '<img src="' + avatarData + '" alt="' + u.first_name + '" class="player-avatar-img">';
            }
        });
        
        var avatarHtml = u.avatar 
            ? '<img src="' + u.avatar + '" alt="' + u.first_name + '" class="player-avatar-img">'
            : '<span class="player-avatar-icon">🧑</span>';
        
        var isMe = (u.id === currentUser.id);
        var isSleeping = isMe && window.isSleeping;
        var meClass = isMe ? ' player-avatar-me' : '';
        var sleepClass = isSleeping ? ' player-avatar-sleeping' : '';
        
        html += 
            '<div class="player-avatar' + meClass + sleepClass + '" data-user-id="' + u.id + '" onclick="showPlayerCard(' + u.id + ')">' +
                '<div class="player-avatar-wrapper">' +
                    '<div class="player-avatar-main">' + avatarHtml + '</div>' +
                    '<span class="player-status online"></span>' +
                    (isSleeping ? '<span class="sleep-indicator">💤</span>' : '') +
                '</div>' +
                '<span class="player-name">' + u.first_name + '</span>' +
                (isMe ? '<span class="player-name-badge">(you)</span>' : '') +
            '</div>';
    });
    container.innerHTML = html;
}

// ============================================
// ОТОБРАЖЕНИЕ СООБЩЕНИЙ
// ============================================

function renderMessages(messages) {
    var container = document.getElementById('chatMessages');
    if (!container) return;
    container.innerHTML = '';
    
    if (!messages || messages.length === 0) {
        container.innerHTML = '<div class="empty-state">📭 No messages yet</div>';
        return;
    }
    
    var sorted = messages.slice().sort(function(a, b) {
        return new Date(a.created_at) - new Date(b.created_at);
    });
    
    sorted.forEach(function(msg) {
        displayMessage(msg, false);
    });
    container.scrollTop = container.scrollHeight;
}

function displayMessage(data, scroll = true) {
    var container = document.getElementById('chatMessages');
    if (!container) return;
    
    var existing = container.querySelector('[data-msg-id="' + data.id + '"]');
    if (existing) return;
    
    var msgDiv = document.createElement('div');
    msgDiv.className = 'chat-message';
    msgDiv.setAttribute('data-msg-id', data.id);
    
    if (data.message_type === 'system') {
        msgDiv.classList.add('system');
    }
    
    var time = new Date(data.created_at).toLocaleTimeString('ru-RU', {
        hour: '2-digit',
        minute: '2-digit'
    });
    
    if (data.message_type === 'system') {
        msgDiv.innerHTML = 
            '<span class="msg-time">[' + time + ']</span>' +
            '<span class="msg-text">🔵 ' + data.message + '</span>';
    } else {
        var title = getTitleLabel(data.user_title) || '';
        var roomTag = data.room_name ? ' [📍' + data.room_name + ']' : '';
        
        var messageHtml = formatMessageWithMentions(data.message);
        
        msgDiv.innerHTML = 
            '<span class="msg-time">[' + time + ']</span>' +
            '<span class="msg-name" onclick="showPlayerCard(' + data.user_id + ')" style="cursor:pointer;color:#d4af37;font-weight:600;">' + 
                title + ' ' + data.user_name + 
            '</span>' +
            '<span class="msg-room">' + roomTag + '</span>' +
            '<span class="msg-text">: ' + messageHtml + '</span>';
    }
    
    container.appendChild(msgDiv);
    if (scroll) {
        container.scrollTop = container.scrollHeight;
    }
}

// ============================================
// ФОРМАТИРОВАНИЕ СООБЩЕНИЙ С УПОМИНАНИЯМИ
// ============================================

function formatMessageWithMentions(message) {
    if (!message) return message;
    
    var html = message;
    
    // Обрабатываем @упоминания пользователей
    html = html.replace(/@([a-zA-Zа-яА-ЯёЁ0-9\-_ ]+)/g, function(match, name) {
        // Ищем пользователя по имени в кеше сообщений
        var userId = findUserByName(name);
        if (userId) {
            return '<span class="mention-user" onclick="event.stopPropagation(); showPlayerCard(' + userId + ');" style="cursor:pointer;color:#4ade80;font-weight:600;text-decoration:underline;text-underline-offset:2px;">@' + name + '</span>';
        }
        // Если не нашли, просто подсвечиваем
        return '<span class="mention-user" style="color:#4ade80;font-weight:600;">@' + name + '</span>';
    });
    
    // Обрабатываем #упоминания комнат
    html = html.replace(/#([a-zA-Zа-яА-ЯёЁ0-9\-_ ]+)/g, function(match, name) {
        return '<span class="mention-room" onclick="event.stopPropagation(); switchRoomByName(\'' + name.replace(/'/g, "\\'") + '\');" style="cursor:pointer;color:#d4af37;font-weight:600;text-decoration:underline;text-underline-offset:2px;">#' + name + '</span>';
    });
    
    return html;
}

function findUserByName(name) {
    // Ищем в кеше сообщений
    var allMessages = messagesCache.global.concat(messagesCache.local);
    for (var i = 0; i < allMessages.length; i++) {
        var msg = allMessages[i];
        var fullName = msg.user_name || '';
        if (fullName.toLowerCase().indexOf(name.toLowerCase()) !== -1) {
            return msg.user_id;
        }
    }
    
    // Если не нашли в сообщениях, ищем в списке онлайн-игроков
    var players = document.querySelectorAll('.player-avatar');
    for (var j = 0; j < players.length; j++) {
        var playerName = players[j].querySelector('.player-name');
        if (playerName) {
            var pName = playerName.textContent.trim().toLowerCase();
            if (pName.indexOf(name.toLowerCase()) !== -1) {
                var userId = players[j].dataset.userId;
                if (userId) return parseInt(userId);
            }
        }
    }
    
    return null;
}

function addSystemMessage(text) {
    displayMessage({
        id: 'system-' + Date.now(),
        message_type: 'system',
        message: text,
        created_at: new Date().toISOString()
    });
}

function sendMessage() {
    var input = document.getElementById('chatInput');
    var message = input.value.trim();
    
    if (!message) {
        console.warn('⚠️ Empty message');
        return;
    }
    
    if (!socket) {
        console.warn('⚠️ Socket not initialized');
        addSystemMessage('❌ Connection error: socket not ready');
        return;
    }
    
    if (!isSocketConnected) {
        console.warn('⚠️ Socket not connected');
        addSystemMessage('❌ Not connected to server');
        return;
    }
    
    var data = {
        message: message,
        message_type: currentChatType === 'local' ? 'local' : 'global'
    };
    
    console.log('📤 Sending message:', data);
    socket.emit('send_message', data);
    input.value = '';
    
    var suggestions = document.getElementById('mentionSuggestions');
    if (suggestions) suggestions.style.display = 'none';
}

// ============================================
// УПОМИНАНИЯ
// ============================================

function handleMentionInput(e) {
    var input = e.target;
    var value = input.value;
    var cursorPos = input.selectionStart;
    var textBefore = value.substring(0, cursorPos);
    
    var match = textBefore.match(/[@#]([a-zA-Zа-яА-ЯёЁ0-9\- ]*)$/);
    
    var suggestions = document.getElementById('mentionSuggestions');
    if (!suggestions) return;
    
    if (match) {
        var type = match[0][0];
        var query = match[1] || '';
        
        if (query.length === 0 || query.length < 1) {
            suggestions.style.display = 'none';
            return;
        }
        
        var url = type === '@' 
            ? API_URL + '/users/search?query=' + encodeURIComponent(query)
            : API_URL + '/rooms/search?query=' + encodeURIComponent(query);
        
        clearTimeout(mentionTimeout);
        mentionTimeout = setTimeout(function() {
            fetch(url)
                .then(function(response) { 
                    if (!response.ok) {
                        if (response.status === 422) {
                            suggestions.style.display = 'none';
                            return [];
                        }
                        throw new Error('Search failed');
                    }
                    return response.json(); 
                })
                .then(function(data) {
                    mentionSuggestionsData = data || [];
                    if (data && data.length > 0) {
                        showSuggestions(data, type, input);
                    } else {
                        suggestions.style.display = 'none';
                    }
                })
                .catch(function(error) {
                    console.warn('Search error:', error);
                    suggestions.style.display = 'none';
                });
        }, 300);
    } else {
        suggestions.style.display = 'none';
    }
}

function showSuggestions(data, type, input) {
    var suggestions = document.getElementById('mentionSuggestions');
    if (!suggestions) return;
    
    suggestions.innerHTML = '';
    
    data.forEach(function(item) {
        var div = document.createElement('div');
        div.className = 'mention-item';
        
        var displayName = type === '@' 
            ? (item.title ? getTitleLabel(item.title) + ' ' : '') + item.name
            : item.name;
        
        if (type === '@' && item.last_name) {
            displayName = item.first_name + ' ' + item.last_name;
            if (item.title) {
                displayName = getTitleLabel(item.title) + ' ' + displayName;
            }
        }
        
        div.textContent = type + displayName;
        div.dataset.id = item.id;
        div.dataset.name = type === '@' ? item.first_name + ' ' + item.last_name : item.name;
        
        div.addEventListener('click', function() {
            insertMention(type + this.dataset.name, input);
        });
        
        div.addEventListener('mouseenter', function() {
            this.style.background = 'rgba(212, 175, 55, 0.05)';
        });
        div.addEventListener('mouseleave', function() {
            this.style.background = 'transparent';
        });
        
        suggestions.appendChild(div);
    });
    
    var rect = input.getBoundingClientRect();
    var scrollTop = window.scrollY || document.documentElement.scrollTop;
    
    suggestions.style.position = 'fixed';
    suggestions.style.left = rect.left + 'px';
    suggestions.style.top = (rect.bottom + 2) + 'px';
    suggestions.style.maxWidth = (rect.width || 300) + 'px';
    suggestions.style.display = 'block';
    suggestions.style.zIndex = '9999';
    
    var suggestionsRect = suggestions.getBoundingClientRect();
    if (suggestionsRect.bottom > window.innerHeight) {
        suggestions.style.top = (rect.top - suggestionsRect.height - 2) + 'px';
    }
}

function insertMention(text, input) {
    var value = input.value;
    var cursorPos = input.selectionStart;
    var before = value.substring(0, cursorPos);
    var after = value.substring(cursorPos);
    
    var match = before.match(/[@#][a-zA-Zа-яА-ЯёЁ0-9\- ]*$/);
    if (match) {
        var newText = before.substring(0, before.length - match[0].length) + text + ' ';
        input.value = newText + after;
        input.focus();
        
        var newPos = newText.length;
        input.setSelectionRange(newPos, newPos);
    }
    
    var suggestions = document.getElementById('mentionSuggestions');
    if (suggestions) {
        suggestions.style.display = 'none';
        suggestions.innerHTML = '';
    }
    mentionSuggestionsData = [];
}

// ============================================
// КАРТОЧКА ИГРОКА
// ============================================

function showPlayerCard(id) {
    var modal = document.getElementById('playerCardModal');
    var body = document.getElementById('playerCardBody');
    if (!modal || !body) return;
    
    body.innerHTML = '<div style="text-align:center;padding:20px;color:var(--color-text-dim);">⏳ Loading...</div>';
    modal.style.display = 'flex';
    
    var userData = null;
    var avatarData = null;
    var requestsCompleted = 0;
    
    function checkComplete() {
        requestsCompleted++;
        if (requestsCompleted === 2) {
            renderPlayerCard(userData, avatarData);
        }
    }
    
    fetch(API_URL + '/users/' + id)
        .then(function(response) {
            if (!response.ok) throw new Error('Player not found');
            return response.json();
        })
        .then(function(player) {
            userData = player;
            checkComplete();
        })
        .catch(function(error) {
            console.error('Error loading player:', error);
            body.innerHTML = '<div style="text-align:center;padding:20px;color:#EF5350;">❌ Failed to load player</div>';
        });
    
    fetch(API_URL + '/users/' + id + '/avatar')
        .then(function(res) { return res.ok ? res.json() : null; })
        .then(function(data) {
            avatarData = data;
            checkComplete();
        })
        .catch(function() {
            avatarData = null;
            checkComplete();
        });
}

function renderPlayerCard(player, avatarData) {
    var body = document.getElementById('playerCardBody');
    if (!body || !player) return;
    
    var age = getAge(player.birth_date);
    var titleLabel = player.title || '';
    var classLabel = getClassLabel(player.class_type);
    
    var avatarHtml = (avatarData && avatarData.avatar) 
        ? '<img src="' + avatarData.avatar + '" alt="Avatar" class="player-card-avatar-img">'
        : '<span class="player-card-avatar-icon">🧑</span>';
    
    var outfitHtml = '';
    if (player.outfit_url) {
        outfitHtml = 
            '<div class="player-card-outfit-section">' +
                '<div class="player-card-label">👔 Outfit</div>' +
                '<div class="player-card-outfit-container">' +
                    '<img src="' + player.outfit_url + '" alt="Outfit" class="player-card-outfit-img" onerror="this.style.display=\'none\'">' +
                '</div>' +
            '</div>';
    }
    
    body.innerHTML = 
        '<div class="player-card-header">' +
            '<div class="player-card-avatar">' + avatarHtml + '</div>' +
            '<div class="player-card-info">' +
                '<div class="player-card-name">' + (titleLabel ? titleLabel + ' ' : '') + player.first_name + ' ' + player.last_name + '</div>' +
                '<div class="player-card-class">' + classLabel + '</div>' +
            '</div>' +
        '</div>' +
        outfitHtml +
        '<div class="player-card-details">' +
            '<div class="player-card-detail"><span class="player-card-label">📅 Age</span><span class="player-card-value">' + age + ' years (in 1927)</span></div>' +
            '<div class="player-card-detail"><span class="player-card-label">🚢 Class</span><span class="player-card-value">' + classLabel + '</span></div>' +
            '<div class="player-card-detail" style="grid-column:1/-1;"><span class="player-card-label">📖 Bio</span><span class="player-card-value">' + (player.bio || 'No bio yet') + '</span></div>' +
        '</div>';
}

function closePlayerCard() {
    var modal = document.getElementById('playerCardModal');
    if (modal) modal.style.display = 'none';
}

// ============================================
// ПЕРЕКЛЮЧЕНИЕ КОМНАТ
// ============================================

function switchRoom(roomId) {
    console.log('🔄 Switching to room:', roomId);
    if (roomId === currentRoomId) {
        addSystemMessage('You are already in this room');
        return;
    }
    
    var formData = new FormData();
    formData.append('room_id', roomId);
    
    fetch(API_URL + '/users/' + currentUser.id + '/room', {
        method: 'POST',
        body: formData
    })
    .then(function(response) { return response.json(); })
    .then(function(data) {
        console.log('✅ Room changed:', data);
        currentRoomId = data.room_id;
        currentRoomName = data.room_name || 'Unknown';
        updateUI();
        
        if (socket && isSocketConnected) {
            socket.emit('join_room', { room_id: roomId });
        }
        
        addSystemMessage('You entered ' + currentRoomName);
        
        messagesCache.local = [];
        if (currentChatType === 'local') {
            var container = document.getElementById('chatMessages');
            if (container) container.innerHTML = '<div class="empty-state">📭 No messages yet</div>';
        }
    })
    .catch(function(error) {
        console.error('❌ Error changing room:', error);
        addSystemMessage('Error changing room');
    });
}

function switchRoomByName(roomName) {
    fetch(API_URL + '/rooms/search?query=' + encodeURIComponent(roomName))
        .then(function(response) { return response.json(); })
        .then(function(rooms) {
            if (rooms && rooms.length > 0) {
                var room = rooms[0];
                if (room.id !== currentRoomId) {
                    switchRoom(room.id);
                } else {
                    addSystemMessage('You are already in ' + room.name);
                }
            } else {
                addSystemMessage('Room not found');
            }
        })
        .catch(function(error) {
            console.error('Error finding room:', error);
        });
}

// ============================================
// НАСТРОЙКИ
// ============================================

function showSettings() {
    var modal = document.getElementById('settingsModal');
    if (!modal) return;
    
    var toggle = document.getElementById('rpgToggle');
    if (toggle) toggle.checked = rpgMode;
    
    var outfitInput = document.getElementById('outfitInput');
    if (outfitInput && currentUser && currentUser.outfit_url) {
        outfitInput.value = currentUser.outfit_url;
    }
    
    modal.style.display = 'flex';
}

function closeSettings() {
    var modal = document.getElementById('settingsModal');
    if (modal) modal.style.display = 'none';
}

function saveOutfit() {
    var outfitInput = document.getElementById('outfitInput');
    var outfitUrl = outfitInput.value.trim();
    
    if (!outfitUrl) {
        alert('❌ Please enter a valid URL');
        return;
    }
    
    var formData = new FormData();
    formData.append('outfit_url', outfitUrl);
    
    fetch(API_URL + '/users/' + currentUser.id + '/outfit', {
        method: 'POST',
        body: formData
    })
    .then(function(response) {
        if (!response.ok) {
            return response.json().then(function(err) {
                throw new Error(err.detail || 'Error saving outfit');
            });
        }
        return response.json();
    })
    .then(function(data) {
        currentUser.outfit_url = data.outfit_url;
        sessionStorage.setItem('gameUser', JSON.stringify(currentUser));
        alert('✅ Outfit saved!');
        closeSettings();
    })
    .catch(function(error) {
        alert('❌ Error: ' + error.message);
        console.error('Outfit save error:', error);
    });
}

function removeOutfit() {
    if (!confirm('Remove your outfit image?')) return;
    
    fetch(API_URL + '/users/' + currentUser.id + '/outfit', {
        method: 'DELETE'
    })
    .then(function(response) {
        if (!response.ok) {
            return response.json().then(function(err) {
                throw new Error(err.detail || 'Error removing outfit');
            });
        }
        return response.json();
    })
    .then(function() {
        currentUser.outfit_url = null;
        sessionStorage.setItem('gameUser', JSON.stringify(currentUser));
        document.getElementById('outfitInput').value = '';
        alert('✅ Outfit removed!');
        closeSettings();
    })
    .catch(function(error) {
        alert('❌ Error: ' + error.message);
        console.error('Outfit remove error:', error);
    });
}

// ============================================
// ИВЕНТЫ В ИГРЕ — СУДОВАЯ ГАЗЕТА
// ============================================

var currentEvent = null;
var eventUpdateInterval = null;
var isTyping = false;
var typewriterTimer = null;
var charSpeedMin = 45;
var charSpeedMax = 75;

// ============================================
// ЗАГРУЗКА АКТИВНЫХ ИВЕНТОВ
// ============================================

function loadActiveEvents() {
    var newsContent = document.getElementById('newsContent');
    if (!newsContent) {
        console.warn('⚠️ newsContent not found');
        return;
    }
    
    fetch(API_URL + '/events/active')
        .then(function(response) { 
            if (!response.ok) throw new Error('Failed to fetch events');
            return response.json(); 
        })
        .then(function(events) {
            console.log('📰 Events loaded:', events);
            
            // Сначала показываем шапку газеты
            var headerHtml = 
                '<div class="news-header">' +
                    '<div class="news-title"><span class="gold">✦</span> PROMETHEUS <span class="gold">✦</span></div>' +
                    '<div class="news-subtitle">The Official Daily Journal of the M.V. Prometheus</div>' +
                    '<div class="news-meta">' +
                        '<span class="edition">✦ CHRISTMAS CRUISE 1927 ✦</span>' +
                        '<span class="date" id="newsDate">-- ------ ----</span>' +
                        '<span class="time" id="newsTime">🕐 --:-- MSK</span>' +
                    '</div>' +
                '</div>';
            
            // Обновляем время в шапке
            var now = new Date();
            var hours = String(now.getHours()).padStart(2, '0');
            var minutes = String(now.getMinutes()).padStart(2, '0');
            var day = now.getDate();
            var month = ['January', 'February', 'March', 'April', 'May', 'June', 
                           'July', 'August', 'September', 'October', 'November', 'December'][now.getMonth()];
            var year = now.getFullYear();
            
            var dateStr = day + ' ' + month + ' ' + year;
            var timeStr = '🕐 ' + hours + ':' + minutes + ' MSK';
            
            // Сохраняем шапку и добавляем контент
            var contentHtml = headerHtml;
            
            if (events && events.length > 0) {
                var event = events[0];
                contentHtml += displayEventContent(event);
            } else {
                contentHtml += getDefaultNewsContent();
            }
            
            newsContent.innerHTML = contentHtml;
            
            // Обновляем дату и время в шапке
            var dateEl = document.getElementById('newsDate');
            var timeEl = document.getElementById('newsTime');
            if (dateEl) dateEl.textContent = dateStr;
            if (timeEl) timeEl.textContent = timeStr;
            
            // Если есть ивент — запускаем печатную машинку
            if (events && events.length > 0) {
                var event = events[0];
                startTypewriter(event.description);
            }
        })
        .catch(function(error) {
            console.error('Error loading events:', error);
            showDefaultNews(newsContent);
        });
}

function displayEventContent(event) {
    var startTime = new Date(event.start_time);
    var timeStr = startTime.toLocaleString('ru-RU', {
        day: 'numeric',
        month: 'long',
        hour: '2-digit',
        minute: '2-digit'
    });
    
    return '<div class="news-event">' +
        '<div class="news-event-header">' +
            '<span class="news-event-title">📰 ' + event.title + '</span>' +
            '<span class="news-event-time">🕐 ' + timeStr + '</span>' +
        '</div>' +
        '<div class="news-event-weather">' +
            (event.weather ? '☁️ ' + event.weather : '') +
            (event.temperature ? ' • 🌡️ ' + event.temperature + '°C' : '') +
        '</div>' +
        '<div class="news-event-description" id="eventDescription">' +
            '<span class="typewriter-cursor">|</span>' +
        '</div>' +
    '</div>';
}

function getDefaultNewsContent() {
    return '<div class="news-item"><span class="news-bullet">✦</span><span class="news-text">Calm sea, excellent visibility</span></div>' +
        '<div class="news-item"><span class="news-bullet">✦</span><span class="news-text">Temperature: +22°C</span></div>' +
        '<div class="news-item"><span class="news-bullet">✦</span><span class="news-text">Ship is on schedule</span></div>' +
        '<div class="news-item"><span class="news-bullet">✦</span><span class="news-text">Course: New York → Havana</span></div>';
}

function showDefaultNews(newsContent) {
    var headerHtml = 
        '<div class="news-header">' +
            '<div class="news-title"><span class="gold">✦</span> PROMETHEUS <span class="gold">✦</span></div>' +
            '<div class="news-subtitle">The Official Daily Journal of the M.V. Prometheus</div>' +
            '<div class="news-meta">' +
                '<span class="edition">✦ CHRISTMAS CRUISE 1927 ✦</span>' +
                '<span class="date" id="newsDate">-- ------ ----</span>' +
                '<span class="time" id="newsTime">🕐 --:-- MSK</span>' +
            '</div>' +
        '</div>';
    
    var now = new Date();
    var hours = String(now.getHours()).padStart(2, '0');
    var minutes = String(now.getMinutes()).padStart(2, '0');
    var day = now.getDate();
    var month = ['January', 'February', 'March', 'April', 'May', 'June', 
                   'July', 'August', 'September', 'October', 'November', 'December'][now.getMonth()];
    var year = now.getFullYear();
    
    var dateStr = day + ' ' + month + ' ' + year;
    var timeStr = '🕐 ' + hours + ':' + minutes + ' MSK';
    
    newsContent.innerHTML = headerHtml + getDefaultNewsContent();
    
    var dateEl = document.getElementById('newsDate');
    var timeEl = document.getElementById('newsTime');
    if (dateEl) dateEl.textContent = dateStr;
    if (timeEl) timeEl.textContent = timeStr;
}

// ============================================
// ОТОБРАЖЕНИЕ ИВЕНТА
// ============================================

function displayEvent(event, newsContent) {
    currentEvent = event;
    
    var startTime = new Date(event.start_time);
    var timeStr = startTime.toLocaleString('ru-RU', {
        day: 'numeric',
        month: 'long',
        hour: '2-digit',
        minute: '2-digit'
    });
    
    var html = 
        '<div class="news-event">' +
            '<div class="news-event-header">' +
                '<span class="news-event-title">📰 ' + event.title + '</span>' +
                '<span class="news-event-time">🕐 ' + timeStr + '</span>' +
            '</div>' +
            '<div class="news-event-weather">' +
                (event.weather ? '☁️ ' + event.weather : '') +
                (event.temperature ? ' • 🌡️ ' + event.temperature + '°C' : '') +
            '</div>' +
            '<div class="news-event-description" id="eventDescription">' +
                '<span class="typewriter-cursor">|</span>' +
            '</div>' +
        '</div>';
    
    newsContent.innerHTML = html;
    startTypewriter(event.description);
}

// ============================================
// ПЕЧАТНАЯ МАШИНКА (РЕАЛИСТИЧНАЯ)
// ============================================

function startTypewriter(text) {
    var container = document.getElementById('eventDescription');
    if (!container) return;
    
    stopTypewriter();
    
    isTyping = true;
    var index = 0;
    
    container.innerHTML = '<span class="typewriter-cursor">|</span>';
    
    function typeNextChar() {
        if (!isTyping) return;
        
        if (index < text.length) {
            var currentHtml = container.innerHTML;
            currentHtml = currentHtml.replace(/<span class="typewriter-cursor">[|]*<\/span>/, '');
            
            var char = text.charAt(index);
            var escapedChar = char === '<' ? '&lt;' : 
                             char === '>' ? '&gt;' : 
                             char === '&' ? '&amp;' : 
                             char === ' ' ? '&nbsp;' : char;
            
            container.innerHTML = currentHtml + escapedChar + '<span class="typewriter-cursor">|</span>';
            index++;
            
            // Реалистичная скорость печати
            var delay = charSpeedMin + Math.random() * (charSpeedMax - charSpeedMin);
            
            // Случайные "задумчивые" паузы
            if (Math.random() < 0.05) {
                delay += 100 + Math.random() * 200;
            }
            
            // Пауза перед знаками препинания
            if (char === '.' || char === ',' || char === '!' || char === '?') {
                delay += 80 + Math.random() * 100;
            }
            
            typewriterTimer = setTimeout(typeNextChar, delay);
        } else {
            isTyping = false;
            var finalHtml = container.innerHTML;
            finalHtml = finalHtml.replace(/<span class="typewriter-cursor">[|]*<\/span>/, '');
            container.innerHTML = finalHtml;
        }
    }
    
    typewriterTimer = setTimeout(typeNextChar, 300);
}

// ============================================
// ОСТАНОВКА ПЕЧАТИ
// ============================================

function stopTypewriter() {
    if (typewriterTimer) {
        clearTimeout(typewriterTimer);
        typewriterTimer = null;
    }
    isTyping = false;
}

// ============================================
// СТАНДАРТНЫЕ НОВОСТИ
// ============================================

function showDefaultNews(newsContent) {
    newsContent.innerHTML =
        '<div class="news-item"><span class="news-bullet">✦</span><span class="news-text">Calm sea, excellent visibility</span></div>' +
        '<div class="news-item"><span class="news-bullet">✦</span><span class="news-text">Temperature: +22°C</span></div>' +
        '<div class="news-item"><span class="news-bullet">✦</span><span class="news-text">Ship is on schedule</span></div>' +
        '<div class="news-item"><span class="news-bullet">✦</span><span class="news-text">Course: New York → Havana</span></div>';
}

// ============================================
// ОБНОВЛЕНИЕ ИВЕНТОВ (ПЕРИОДИЧЕСКАЯ ПРОВЕРКА)
// ============================================

function startEventUpdates() {
    if (eventUpdateInterval) clearInterval(eventUpdateInterval);
    eventUpdateInterval = setInterval(function() {
        loadActiveEvents();
    }, 30000); // Проверяем каждые 30 секунд
}

// ============================================
// ДЕЙСТВИЯ
// ============================================

function showMap() { alert('🗺️ Map coming soon'); }
function showInventory() { alert('🎒 Inventory coming soon'); }
function showCrew() { alert('👥 Crew list coming soon'); }

function logoutGame() {
    if (confirm('Are you sure you want to logout?')) {
        sessionStorage.removeItem('gameUser');
        window.location.href = 'index.html';
    }
}

// ============================================
// ВСПОМОГАТЕЛЬНЫЕ
// ============================================

function getTitleLabel(title) {
    var titles = { 'capt':'Captain','officer':'Officer','sir':'Sir','lady':'Lady','dr':'Dr.','prof':'Prof.','mr':'Mr.','mrs':'Mrs.','miss':'Miss','ms':'Ms.' };
    return titles[title] || title;
}

function getAvatarIcon(title) {
    var icons = { 'capt':'⚓','officer':'🌟','sir':'🎩','lady':'👒','dr':'💉','prof':'📚','mr':'👔','mrs':'👗','miss':'🌹','ms':'🌺' };
    return icons[title] || '🧑';
}

function getClassLabel(classId) {
    var labels = { '1':'First Class','2':'Tourist Class','3':'Third Class','crew':'Crew' };
    return labels[classId] || 'Unknown';
}

// ============================================
// ГЛОБАЛЬНЫЙ ДОСТУП
// ============================================

window.switchRoom = switchRoom;
window.switchRoomByName = switchRoomByName;
window.showPlayerCard = showPlayerCard;
window.closePlayerCard = closePlayerCard;
window.showRoomDescription = showRoomDescription;
window.closeRoomInfo = closeRoomInfo;
window.showSettings = showSettings;
window.closeSettings = closeSettings;
window.showFoodMenu = showFoodMenu;
window.closeFoodMenu = closeFoodMenu;
window.eatFood = eatFood;
window.washUp = washUp;
window.startSleep = startSleep;
window.wakeUp = wakeUp;
window.toggleRPG = toggleRPG;
window.logoutGame = logoutGame;
window.saveOutfit = saveOutfit;
window.removeOutfit = removeOutfit;
window.cl = window.cl;