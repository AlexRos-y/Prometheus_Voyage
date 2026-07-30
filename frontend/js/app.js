// ============================================
// AJAX VOYAGE - ГЛАВНЫЙ СКРИПТ
// ============================================

document.addEventListener('DOMContentLoaded', function() {
    console.log('🏛️ Аякс Вояж — Трансатлантическое путешествие 1920');
});

// ============================================
// ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ ДЛЯ РАБОТЫ С ДАННЫМИ
// ============================================

function getPassengers() {
    var data = localStorage.getItem('passengers');
    if (data) {
        return JSON.parse(data);
    }
    
    // Создаём тестовые данные
    var testData = [
        {
            id: 1,
            title: 'capt',
            firstName: 'Эдвард',
            lastName: 'Робертс',
            email: 'edward.roberts@example.com',
            birthDate: '1875-03-20',
            class: 'crew',
            registrationDate: new Date().toISOString()
        },
        {
            id: 2,
            title: 'officer',
            firstName: 'Томас',
            lastName: 'Уильямс',
            email: 'thomas.williams@example.com',
            birthDate: '1880-07-15',
            class: 'crew',
            registrationDate: new Date().toISOString()
        },
        {
            id: 3,
            title: 'sir',
            firstName: 'Генри',
            lastName: 'Смит',
            email: 'henry.smith@example.com',
            birthDate: '1885-05-15',
            class: '1',
            registrationDate: new Date().toISOString()
        },
        {
            id: 4,
            title: 'lady',
            firstName: 'Элизабет',
            lastName: 'Уайт',
            email: 'elizabeth.white@example.com',
            birthDate: '1890-08-22',
            class: '1',
            registrationDate: new Date().toISOString()
        },
        {
            id: 5,
            title: 'mr',
            firstName: 'Джон',
            lastName: 'Браун',
            email: 'john.brown@example.com',
            birthDate: '1882-11-10',
            class: '2',
            registrationDate: new Date().toISOString()
        },
        {
            id: 6,
            title: 'miss',
            firstName: 'Маргарет',
            lastName: 'Дэвис',
            email: 'margaret.davis@example.com',
            birthDate: '1895-12-03',
            class: '3',
            registrationDate: new Date().toISOString()
        }
    ];
    localStorage.setItem('passengers', JSON.stringify(testData));
    return testData;
}

function savePassengers(passengers) {
    localStorage.setItem('passengers', JSON.stringify(passengers));
}

// ============================================
// AJAX VOYAGE - ВХОД В ИГРУ
// ============================================

function loginGame() {
    // Спрашиваем email и пароль
    var email = prompt('📧 Введите email:');
    if (!email) return;
    
    var password = prompt('🔐 Введите пароль:');
    if (!password) return;
    
    // Ищем пользователя в БД
    fetch(API_URL + '/users')
        .then(function(response) { return response.json(); })
        .then(function(users) {
            var user = users.find(function(u) {
                return u.email === email && u.password_hash === password;
            });
            
            if (!user) {
                alert('❌ Неверный email или пароль!');
                return;
            }
            
            // Сохраняем пользователя в сессии
            sessionStorage.setItem('gameUser', JSON.stringify(user));
            
            // Показываем загрузку
            showLoadingScreen(user);
        })
        .catch(function(error) {
            alert('❌ Ошибка подключения к серверу: ' + error.message);
        });
}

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
            '<div style="font-size:4rem;margin-bottom:20px;">🚢</div>' +
            '<h2 style="font-family:var(--font-primary);color:var(--color-primary);' +
                'letter-spacing:6px;margin-bottom:10px;">ЗАГРУЗКА</h2>' +
            '<p style="color:var(--color-text-muted);font-family:var(--font-secondary);' +
                'letter-spacing:2px;margin-bottom:30px;">' +
                'Добро пожаловать на борт, ' + user.first_name + ' ' + user.last_name + '!' +
            '</p>' +
            '<div style="width:100%;height:2px;background:rgba(212,175,55,0.1);' +
                'border-radius:2px;overflow:hidden;margin-bottom:20px;">' +
                '<div id="loadingBar" style="width:0%;height:100%;' +
                    'background:linear-gradient(to right,var(--color-primary),var(--color-primary-light));' +
                    'transition:width 0.3s ease;border-radius:2px;"></div>' +
            '</div>' +
            '<p id="loadingText" style="color:var(--color-text-dim);font-size:0.8rem;' +
                'letter-spacing:2px;">Загрузка ресурсов...</p>' +
            '<button id="startGameBtn" style="display:none;margin-top:30px;' +
                'padding:16px 48px;background:var(--gradient-btn-primary);' +
                'border:none;border-radius:8px;font-family:var(--font-primary);' +
                'font-size:1.2rem;letter-spacing:4px;color:var(--color-text-dark);' +
                'cursor:pointer;transition:all 0.3s ease;box-shadow:0 4px 30px rgba(212,175,55,0.3);' +
                '" onclick="startGame()">🎮 НАЧАТЬ ИГРУ</button>' +
        '</div>';
    
    document.body.appendChild(overlay);
    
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
        progress += Math.random() * 15 + 5;
        if (progress > 100) progress = 100;
        
        document.getElementById('loadingBar').style.width = progress + '%';
        
        if (progress > textIndex * 25 && textIndex < texts.length) {
            document.getElementById('loadingText').textContent = texts[textIndex];
            textIndex++;
        }
        
        if (progress >= 100) {
            clearInterval(interval);
            document.getElementById('loadingText').textContent = '✅ Загрузка завершена!';
            document.getElementById('startGameBtn').style.display = 'block';
        }
    }, 300);
}

function startGame() {
    var overlay = document.getElementById('loadingOverlay');
    overlay.style.opacity = '0';
    setTimeout(function() {
        overlay.remove();
        window.location.href = 'game.html';
    }, 500);
}