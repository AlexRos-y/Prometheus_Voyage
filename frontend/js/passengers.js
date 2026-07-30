// ============================================
// PROMETHEUS VOYAGE - СПИСОК ПАССАЖИРОВ
// ============================================

var API_URL = 'http://localhost:8000/api';
var currentFilter = 'all';
var allPassengers = [];

// ============================================
// ИНИЦИАЛИЗАЦИЯ
// ============================================

document.addEventListener('DOMContentLoaded', function() {
    console.log('📋 Список пассажиров загружен');
    
    // Обработчики табов (фильтров по классам)
    var tabs = document.querySelectorAll('.category-tab');
    tabs.forEach(function(tab) {
        tab.addEventListener('click', function() {
            // Убираем активный класс у всех
            tabs.forEach(function(t) {
                t.classList.remove('active');
            });
            this.classList.add('active');
            
            // Обновляем фильтр
            currentFilter = this.dataset.class;
            renderPassengers(allPassengers);
        });
    });
    
    // Загружаем пассажиров
    loadPassengers();
});

// ============================================
// ЗАГРУЗКА ПАССАЖИРОВ ИЗ БД
// ============================================

function loadPassengers() {
    var container = document.getElementById('passengerList');
    container.innerHTML = '<div class="loading">⏳ Загрузка пассажиров...</div>';
    
    fetch(API_URL + '/users')
        .then(function(response) {
            if (!response.ok) {
                throw new Error('Ошибка загрузки: ' + response.status);
            }
            return response.json();
        })
        .then(function(data) {
            console.log('📡 Загружено пассажиров:', data.length);
            allPassengers = data;
            renderPassengers(allPassengers);
        })
        .catch(function(error) {
            console.error('❌ Ошибка:', error);
            container.innerHTML = 
                '<div class="empty-state">' +
                    '<span class="icon">❌</span>' +
                    '<p>Ошибка загрузки данных</p>' +
                    '<button onclick="loadPassengers()" class="gold-btn" style="margin-top:20px;">Повторить</button>' +
                '</div>';
        });
}

// ============================================
// СОРТИРОВКА ПО ТИТУЛАМ
// ============================================

function getTitlePriority(title) {
    var priorities = {
        'capt': 1,      // Капитан — первый
        'officer': 2,   // Офицер
        'sir': 3,       // Сэр
        'lady': 4,      // Леди
        'dr': 5,        // Доктор
        'prof': 6,      // Профессор
        'mr': 7,        // Мистер
        'mrs': 8,       // Миссис
        'miss': 9,      // Мисс
        'ms': 10        // Мисс (незамужняя)
    };
    return priorities[title] || 99;
}

function sortPassengersByTitle(passengers) {
    return passengers.slice().sort(function(a, b) {
        var priorityA = getTitlePriority(a.title);
        var priorityB = getTitlePriority(b.title);
        if (priorityA !== priorityB) {
            return priorityA - priorityB;
        }
        return (a.last_name || '').localeCompare(b.last_name || '');
    });
}

// ============================================
// ОТОБРАЖЕНИЕ ПАССАЖИРОВ
// ============================================

function renderPassengers(passengers) {
    var container = document.getElementById('passengerList');
    
    // Применяем фильтр по классу
    var filtered = passengers;
    if (currentFilter !== 'all') {
        filtered = passengers.filter(function(p) {
            return p.class_type === currentFilter;
        });
    }
    
    // Сортируем по титулам
    var sorted = sortPassengersByTitle(filtered);
    
    // Если никого нет
    if (sorted.length === 0) {
        container.innerHTML = 
            '<div class="empty-state">' +
                '<span class="icon">📭</span>' +
                '<p>В этой категории пока нет пассажиров</p>' +
            '</div>';
        updateStatistics([]);
        return;
    }
    
    // Очищаем контейнер
    container.innerHTML = '';
    
    // Создаём карточки
    for (var i = 0; i < sorted.length; i++) {
        var p = sorted[i];
        var delay = (i * 0.04).toFixed(2);
        
        // Формируем данные для карточки
        var passengerId = String(p.id).padStart(6, '0');
        var titleLabel = getTitleLabel(p.title);
        var classLabel = getClassLabel(p.class_type);
        var classBadge = getClassBadgeClass(p.class_type);
        
        // ============================================
        // АВАТАРКА (загружается картинкой в БД)
        // ============================================
        // Показываем иконку, а после загрузки аватарки
        // она заменится на картинку через loadAvatarForPassenger
        var avatarHtml = '<span class="passenger-avatar-icon">' + getAvatarIcon(p.title) + '</span>';
        
        // ============================================
        // ПОРТРЕТ (ссылка на картинку, меняется в настройках)
        // ============================================
        var portraitHtml = '';
        if (p.portrait_url) {
            portraitHtml = 
                '<div class="passenger-portrait">' +
                    '<img src="' + p.portrait_url + '" alt="Portrait" class="passenger-portrait-img">' +
                '</div>';
        }
        
        // Создаём карточку
        var card = 
            '<div class="passenger-card" style="animation-delay: ' + delay + 's">' +
                '<div class="passenger-card-glow"></div>' +
                '<div class="passenger-card-row">' +
                    '<div class="passenger-avatar">' + avatarHtml + '</div>' +
                    '<div class="passenger-info">' +
                        '<div class="passenger-title">' + titleLabel + ' ' + p.first_name + ' ' + p.last_name + '</div>' +
                        '<div class="passenger-meta">' +
                            '<span class="passenger-id">#' + passengerId + '</span>' +
                            '<span class="passenger-class-badge ' + classBadge + '">' + classLabel + '</span>' +
                        '</div>' +
                        portraitHtml +
                        '<a href="character.html?id=' + p.id + '" class="passenger-link">ПОДРОБНЕЕ →</a>' +
                    '</div>' +
                '</div>' +
                '<div class="passenger-footer">' +
                    '<span class="passenger-route">NEW YORK → HAVANA</span>' +
                '</div>' +
            '</div>';
        
        container.insertAdjacentHTML('beforeend', card);
        
        // ============================================
        // ЗАГРУЖАЕМ АВАТАРКУ (из БД)
        // ============================================
        loadAvatarForPassenger(p.id, container.lastElementChild);
    }
    
    updateStatistics(sorted);
}

// ============================================
// ЗАГРУЗКА АВАТАРКИ ИЗ БД
// ============================================

function loadAvatarForPassenger(userId, cardElement) {
    fetch(API_URL + '/users/' + userId + '/avatar')
        .then(function(response) {
            if (!response.ok) {
                // Если аватарки нет — оставляем иконку
                return null;
            }
            return response.json();
        })
        .then(function(data) {
            if (data && data.avatar) {
                // Находим контейнер для аватарки в карточке
                var avatarDiv = cardElement.querySelector('.passenger-avatar');
                if (avatarDiv) {
                    avatarDiv.innerHTML = '<img src="' + data.avatar + '" alt="Avatar" class="passenger-avatar-img">';
                }
            }
        })
        .catch(function() {
            // Ошибка — оставляем иконку
        });
}

// ============================================
// СТАТИСТИКА
// ============================================

function updateStatistics(passengers) {
    var counts = {
        '1': 0,
        '2': 0,
        '3': 0,
        'crew': 0
    };
    
    for (var i = 0; i < passengers.length; i++) {
        var p = passengers[i];
        if (counts[p.class_type] !== undefined) {
            counts[p.class_type]++;
        }
    }
    
    document.getElementById('class1Count').textContent = counts['1'] || 0;
    document.getElementById('class2Count').textContent = counts['2'] || 0;
    document.getElementById('class3Count').textContent = counts['3'] || 0;
    document.getElementById('crewCount').textContent = counts['crew'] || 0;
    document.getElementById('totalCount').textContent = passengers.length;
}

// ============================================
// ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
// ============================================

function getTitleLabel(title) {
    var titles = {
        'capt': 'Капитан',
        'officer': 'Офицер',
        'sir': 'Сэр',
        'lady': 'Леди',
        'dr': 'Доктор',
        'prof': 'Профессор',
        'mr': 'Мистер',
        'mrs': 'Миссис',
        'miss': 'Мисс',
        'ms': 'Мисс'
    };
    return titles[title] || title;
}

function getClassLabel(classId) {
    var labels = {
        '1': 'Первый класс',
        '2': 'Туристический',
        '3': 'Третий класс',
        'crew': 'Экипаж'
    };
    return labels[classId] || 'Неизвестно';
}

function getClassBadgeClass(classId) {
    var classes = {
        '1': 'class-1',
        '2': 'class-2',
        '3': 'class-3',
        'crew': 'class-crew'
    };
    return classes[classId] || '';
}

function getAvatarIcon(title) {
    var icons = {
        'capt': '⚓',
        'officer': '🌟',
        'sir': '🎩',
        'lady': '👒',
        'dr': '💉',
        'prof': '📚',
        'mr': '👔',
        'mrs': '👗',
        'miss': '🌹',
        'ms': '🌺'
    };
    return icons[title] || '🧑';
}