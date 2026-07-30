// ============================================
// AJAX VOYAGE - ВХОД В ИГРУ (С ЭНДПОИНТОМ /LOGIN)
// ============================================

var API_URL = 'http://localhost:8000/api';

document.addEventListener('DOMContentLoaded', function() {
    var form = document.getElementById('loginForm');
    var errorMsg = document.getElementById('loginError');
    var loadingMsg = document.getElementById('loginLoading');
    
    // Проверяем, не залогинены ли уже
    if (sessionStorage.getItem('gameUser')) {
        window.location.href = '../game.html';
        return;
    }
    
    form.addEventListener('submit', function(e) {
        e.preventDefault();
        
        if (errorMsg) errorMsg.style.display = 'none';
        if (loadingMsg) loadingMsg.style.display = 'block';
        
        var email = document.getElementById('loginEmail').value.trim();
        var password = document.getElementById('loginPassword').value.trim();
        
        console.log('📧 Email:', email);
        console.log('🔐 Пароль:', password);
        
        if (!email || !password) {
            showError('Заполните все поля!');
            return;
        }
        
        var submitBtn = form.querySelector('.submit-btn');
        submitBtn.disabled = true;
        submitBtn.innerHTML = '⏳ ПРОВЕРКА...';
        
        // Отправляем запрос на /login
        var formData = new FormData();
        formData.append('email', email);
        formData.append('password', password);
        
        fetch(API_URL + '/login', {
            method: 'POST',
            body: formData
        })
        .then(function(response) {
            console.log('📡 Статус ответа:', response.status);
            if (!response.ok) {
                return response.json().then(function(data) {
                    throw new Error(data.detail || 'Ошибка входа');
                });
            }
            return response.json();
        })
        .then(function(user) {
            console.log('✅ Пользователь найден:', user);
            
            // Сохраняем пользователя в сессии
            sessionStorage.setItem('gameUser', JSON.stringify(user));
            
            // Показываем загрузку
            showLoadingScreen(user);
        })
        .catch(function(error) {
            console.error('❌ Ошибка:', error);
            showError(error.message);
            submitBtn.disabled = false;
            submitBtn.innerHTML = '⚓ ВОЙТИ В ИГРУ';
            if (loadingMsg) loadingMsg.style.display = 'none';
        });
    });
});

// ============================================
// ПОКАЗ ОШИБКИ
// ============================================

function showError(message) {
    var errorMsg = document.getElementById('loginError');
    if (errorMsg) {
        errorMsg.textContent = '❌ ' + message;
        errorMsg.style.display = 'block';
    }
    var loadingMsg = document.getElementById('loginLoading');
    if (loadingMsg) {
        loadingMsg.style.display = 'none';
    }
}

// ============================================
// ЭКРАН ЗАГРУЗКИ
// ============================================

function showLoadingScreen(user) {
    // Создаём оверлей загрузки
    var overlay = document.createElement('div');
    overlay.id = 'loadingOverlay';
    overlay.style.cssText = 
        'position:fixed;top:0;left:0;width:100%;height:100%;' +
        'background:rgba(5,5,5,0.92);backdrop-filter:blur(20px);' +
        'display:flex;flex-direction:column;align-items:center;justify-content:center;' +
        'z-index:9999;transition:opacity 0.5s ease;';
    
    overlay.innerHTML = 
        '<div style="text-align:center;max-width:400px;padding:40px;">' +
            '<div style="font-size:4rem;margin-bottom:20px;animation:pulseGlow 2s ease-in-out infinite;">🚢</div>' +
            '<h2 style="font-family:var(--font-primary);color:var(--color-primary);' +
                'letter-spacing:8px;margin-bottom:8px;">ЗАГРУЗКА</h2>' +
            '<p style="color:var(--color-text-muted);font-family:var(--font-secondary);' +
                'letter-spacing:2px;margin-bottom:30px;">' +
                'Добро пожаловать на борт, <span style="color:var(--color-primary);">' + 
                user.first_name + ' ' + user.last_name + '</span>!' +
            '</p>' +
            '<div style="width:100%;height:2px;background:rgba(212,175,55,0.08);' +
                'border-radius:2px;overflow:hidden;margin-bottom:20px;position:relative;">' +
                '<div id="loadingBar" style="width:0%;height:100%;' +
                    'background:linear-gradient(to right,var(--color-primary),var(--color-primary-light));' +
                    'transition:width 0.3s ease;border-radius:2px;box-shadow:0 0 20px var(--shadow-gold);"></div>' +
            '</div>' +
            '<p id="loadingText" style="color:var(--color-text-dim);font-size:0.8rem;' +
                'letter-spacing:2px;font-family:var(--font-ui);">Загрузка ресурсов...</p>' +
            '<button id="startGameBtn" style="display:none;margin-top:30px;' +
                'padding:16px 48px;background:var(--gradient-btn-primary);' +
                'border:none;border-radius:8px;font-family:var(--font-primary);' +
                'font-size:1.1rem;letter-spacing:6px;color:var(--color-text-dark);' +
                'cursor:pointer;transition:all 0.3s ease;box-shadow:0 4px 30px rgba(212,175,55,0.3);' +
                'text-transform:uppercase;" onclick="startGame()">' +
                '🎮 НАЧАТЬ ИГРУ</button>' +
        '</div>';
    
    document.body.appendChild(overlay);
    
    // Добавляем стиль для пульсации
    var style = document.createElement('style');
    style.textContent = 
        '@keyframes pulseGlow {' +
            '0%, 100% { opacity: 0.6; }' +
            '50% { opacity: 1; filter: drop-shadow(0 0 30px rgba(212,175,55,0.3)); }' +
        '}';
    document.head.appendChild(style);
    
    // Эмулируем загрузку
    var progress = 0;
    var texts = [
        'Загрузка ресурсов...',
        'Подключение к серверу...',
        'Загрузка карт...',
        'Подготовка интерфейса...',
        'Почти готово...'
    ];
    var textIndex = 0;
    
    var interval = setInterval(function() {
        progress += Math.random() * 12 + 3;
        if (progress > 100) progress = 100;
        
        var loadingBar = document.getElementById('loadingBar');
        if (loadingBar) loadingBar.style.width = progress + '%';
        
        if (progress > textIndex * 22 && textIndex < texts.length) {
            var loadingText = document.getElementById('loadingText');
            if (loadingText) loadingText.textContent = texts[textIndex];
            textIndex++;
        }
        
        if (progress >= 100) {
            clearInterval(interval);
            var loadingText = document.getElementById('loadingText');
            if (loadingText) loadingText.textContent = '✅ Загрузка завершена!';
            var btn = document.getElementById('startGameBtn');
            if (btn) {
                btn.style.display = 'block';
                btn.style.animation = 'pulseGlow 1.5s ease-in-out infinite';
            }
        }
    }, 250);
}

// ============================================
// СТАРТ ИГРЫ
// ============================================

function startGame() {
    var overlay = document.getElementById('loadingOverlay');
    if (overlay) {
        overlay.style.opacity = '0';
        setTimeout(function() {
            if (overlay) overlay.remove();
            window.location.href = '../game.html';
        }, 500);
    }
}

// ============================================
// ДОБАВЛЯЕМ ФУНКЦИИ В ГЛОБАЛЬНУЮ ОБЛАСТЬ
// ============================================

window.startGame = startGame;
window.showError = showError;