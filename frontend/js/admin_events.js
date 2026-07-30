// ============================================
// ADMIN PANEL — EVENTS
// ============================================

var API_URL = 'http://localhost:8000/api';

document.addEventListener('DOMContentLoaded', function() {
    loadEvents();
    
    document.getElementById('createEventForm').addEventListener('submit', function(e) {
        e.preventDefault();
        createEvent();
    });
});

// ============================================
// ЗАГРУЗКА ИВЕНТОВ
// ============================================

function loadEvents() {
    var container = document.getElementById('eventList');
    container.innerHTML = '<div class="loading">Loading...</div>';
    
    fetch(API_URL + '/events')
        .then(function(response) { return response.json(); })
        .then(function(events) {
            if (!events || events.length === 0) {
                container.innerHTML = '<div class="empty-state">📭 No events yet</div>';
                return;
            }
            
            var html = '';
            events.forEach(function(e) {
                var status = e.is_active ? '🟢 Active' : '🔴 Inactive';
                var start = new Date(e.start_time).toLocaleString();
                var end = new Date(e.end_time).toLocaleString();
                
                html += 
                    '<div class="event-item">' +
                        '<div class="event-item-info">' +
                            '<div class="event-item-title">' + e.title + '</div>' +
                            '<div class="event-item-meta">' +
                                '🕐 ' + start + ' → ' + end + ' | ' +
                                status +
                                (e.weather ? ' | ☁️ ' + e.weather : '') +
                                (e.temperature ? ' | 🌡️ ' + e.temperature + '°C' : '') +
                            '</div>' +
                            '<div class="event-item-desc">' + e.description + '</div>' +
                        '</div>' +
                        '<div class="event-item-actions">' +
                            '<button onclick="toggleEvent(' + e.id + ')" class="toggle-btn">' + (e.is_active ? '⏸' : '▶') + '</button>' +
                            '<button onclick="deleteEvent(' + e.id + ')" class="delete-btn">✕</button>' +
                        '</div>' +
                    '</div>';
            });
            container.innerHTML = html;
        })
        .catch(function(error) {
            console.error('Error loading events:', error);
            container.innerHTML = '<div class="empty-state">❌ Error loading events</div>';
        });
}

// ============================================
// СОЗДАНИЕ ИВЕНТА
// ============================================

function createEvent() {
    var form = document.getElementById('createEventForm');
    var result = document.getElementById('eventResult');
    var btn = form.querySelector('.submit-btn');
    
    var data = {
        title: document.getElementById('eventTitle').value.trim(),
        description: document.getElementById('eventDescription').value.trim(),
        weather: document.getElementById('eventWeather').value.trim() || null,
        temperature: parseInt(document.getElementById('eventTemperature').value) || null,
        start_time: document.getElementById('eventStart').value,
        end_time: document.getElementById('eventEnd').value
    };
    
    if (!data.title || !data.description || !data.start_time || !data.end_time) {
        showResult('eventResult', 'Please fill in all required fields!', 'error');
        return;
    }
    
    btn.disabled = true;
    btn.textContent = '⏳ CREATING...';
    result.style.display = 'none';
    
    fetch(API_URL + '/events', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(data)
    })
    .then(function(response) {
        if (!response.ok) {
            return response.json().then(function(err) {
                throw new Error(err.detail || 'Error creating event');
            });
        }
        return response.json();
    })
    .then(function() {
        showResult('eventResult', '✅ Event created successfully!', 'success');
        form.reset();
        loadEvents();
    })
    .catch(function(error) {
        showResult('eventResult', '❌ ' + error.message, 'error');
    })
    .finally(function() {
        btn.disabled = false;
        btn.textContent = '📰 Create Event';
    });
}

// ============================================
// УДАЛЕНИЕ ИВЕНТА
// ============================================

function deleteEvent(eventId) {
    if (!confirm('Delete this event?')) return;
    
    fetch(API_URL + '/events/' + eventId, {
        method: 'DELETE'
    })
    .then(function(response) {
        if (!response.ok) throw new Error('Error deleting event');
        return response.json();
    })
    .then(function() {
        loadEvents();
    })
    .catch(function(error) {
        alert('❌ ' + error.message);
    });
}

// ============================================
// ВКЛЮЧЕНИЕ/ВЫКЛЮЧЕНИЕ ИВЕНТА
// ============================================

function toggleEvent(eventId) {
    fetch(API_URL + '/events')
        .then(function(response) { return response.json(); })
        .then(function(events) {
            var event = events.find(function(e) { return e.id === eventId; });
            if (!event) return;
            
            var data = {
                is_active: !event.is_active
            };
            
            return fetch(API_URL + '/events/' + eventId, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(data)
            });
        })
        .then(function(response) {
            if (response && !response.ok) throw new Error('Error toggling event');
            loadEvents();
        })
        .catch(function(error) {
            alert('❌ ' + error.message);
        });
}

// ============================================
// ВСПОМОГАТЕЛЬНЫЕ
// ============================================

function showResult(elementId, message, type) {
    var el = document.getElementById(elementId);
    el.textContent = message;
    el.className = 'result-message ' + type;
    el.style.display = 'block';
}