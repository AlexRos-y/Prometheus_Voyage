// ============================================
// ADMIN PANEL
// ============================================

var API_URL = 'http://localhost:8000/api';

document.addEventListener('DOMContentLoaded', function() {
    // Tabs
    document.querySelectorAll('.admin-tab').forEach(function(tab) {
        tab.addEventListener('click', function() {
            document.querySelectorAll('.admin-tab').forEach(function(t) { t.classList.remove('active'); });
            document.querySelectorAll('.admin-tab-content').forEach(function(c) { c.classList.remove('active'); });
            this.classList.add('active');
            var tabName = this.dataset.tab;
            document.getElementById('tab' + tabName.charAt(0).toUpperCase() + tabName.slice(1)).classList.add('active');
            if (tabName === 'cabins') loadCabins();
        });
    });
    
    loadRooms();
    loadRoomSelect();
    
    document.getElementById('createRoomForm').addEventListener('submit', function(e) {
        e.preventDefault();
        createRoom();
    });
    
    document.getElementById('createCabinForm').addEventListener('submit', function(e) {
        e.preventDefault();
        createCabin();
    });
});

function previewRoomImage(input) {
    var preview = document.getElementById('imagePreview');
    if (input.files && input.files[0]) {
        var reader = new FileReader();
        reader.onload = function(e) {
            preview.innerHTML = '<img src="' + e.target.result + '" alt="Preview">';
        };
        reader.readAsDataURL(input.files[0]);
    } else {
        preview.innerHTML = '';
    }
}

function loadRooms() {
    var container = document.getElementById('roomList');
    container.innerHTML = '<div class="loading">Loading...</div>';
    
    fetch(API_URL + '/rooms')
        .then(function(response) { return response.json(); })
        .then(function(rooms) {
            if (!rooms || rooms.length === 0) {
                container.innerHTML = '<div class="empty-state">No rooms yet</div>';
                return;
            }
            var html = '';
            rooms.forEach(function(r) {
                var services = '';
                if (r.has_food) services += '<span class="service-badge food">🍽️</span>';
                if (r.has_sleep) services += '<span class="service-badge sleep">💤</span>';
                if (r.has_hygiene) services += '<span class="service-badge hygiene">🧼</span>';
                var cabinBadge = r.is_cabin ? '<span class="badge cabin">🚪</span>' : '';
                html += 
                    '<div class="room-item">' +
                        '<div class="room-item-info">' +
                            '<div class="room-item-name">#' + r.id + ' ' + r.name + ' ' + cabinBadge + '</div>' +
                            '<div class="room-item-meta">' + (r.class_access || 'All') + ' ' + services + '</div>' +
                        '</div>' +
                        '<div class="room-item-actions">' +
                            '<button onclick="deleteRoom(' + r.id + ')" class="delete-btn">✕</button>' +
                        '</div>' +
                    '</div>';
            });
            container.innerHTML = html;
        })
        .catch(function(error) {
            console.error('Error loading rooms:', error);
            container.innerHTML = '<div class="empty-state">Error loading rooms</div>';
        });
}

function loadRoomSelect() {
    var select = document.querySelector('#createCabinForm select[name="room_id"]');
    if (!select) return;
    select.innerHTML = '<option value="">Loading...</option>';
    
    fetch(API_URL + '/rooms')
        .then(function(response) { return response.json(); })
        .then(function(rooms) {
            select.innerHTML = '<option value="">Select room...</option>';
            rooms.forEach(function(r) {
                var opt = document.createElement('option');
                opt.value = r.id;
                opt.textContent = '#' + r.id + ' ' + r.name;
                select.appendChild(opt);
            });
        })
        .catch(function(error) {
            console.error('Error loading rooms for select:', error);
            select.innerHTML = '<option value="">Error loading rooms</option>';
        });
}

function loadCabins() {
    var container = document.getElementById('cabinList');
    container.innerHTML = '<div class="loading">Loading...</div>';
    
    fetch(API_URL + '/cabins')
        .then(function(response) { return response.json(); })
        .then(function(cabins) {
            if (!cabins || cabins.length === 0) {
                container.innerHTML = '<div class="empty-state">No cabins yet</div>';
                return;
            }
            var html = '';
            cabins.forEach(function(c) {
                var status = c.current_occupancy >= c.max_occupancy ? '🔴 Full' : '🟢 ' + (c.max_occupancy - c.current_occupancy) + ' free';
                html += 
                    '<div class="room-item">' +
                        '<div class="room-item-info">' +
                            '<div class="room-item-name">' + c.number + ' — ' + c.room_name + '</div>' +
                            '<div class="room-item-meta">' + c.current_occupancy + '/' + c.max_occupancy + ' ' + status + '</div>' +
                        '</div>' +
                        '<div class="room-item-actions">' +
                            '<button onclick="deleteCabin(' + c.id + ')" class="delete-btn">✕</button>' +
                        '</div>' +
                    '</div>';
            });
            container.innerHTML = html;
        })
        .catch(function(error) {
            console.error('Error loading cabins:', error);
            container.innerHTML = '<div class="empty-state">Error loading cabins</div>';
        });
}

function createRoom() {
    var form = document.getElementById('createRoomForm');
    var result = document.getElementById('roomResult');
    var fd = new FormData(form);
    
    var name = fd.get('name');
    if (!name || !name.trim()) {
        showResult('roomResult', 'Enter a room name!', 'error');
        return;
    }
    
    var btn = form.querySelector('button');
    btn.disabled = true;
    btn.textContent = '⏳...';
    result.style.display = 'none';
    
    fetch(API_URL + '/rooms', {
        method: 'POST',
        body: fd
    })
    .then(function(response) {
        if (!response.ok) {
            return response.json().then(function(e) {
                throw new Error(e.detail || 'Error');
            });
        }
        return response.json();
    })
    .then(function() {
        showResult('roomResult', '✅ Room created!', 'success');
        form.reset();
        document.getElementById('imagePreview').innerHTML = '';
        loadRooms();
        loadRoomSelect();
    })
    .catch(function(error) {
        showResult('roomResult', '❌ ' + error.message, 'error');
    })
    .finally(function() {
        btn.disabled = false;
        btn.textContent = '➕ Create Room';
    });
}

// ============================================
// СОЗДАНИЕ КАЮТЫ — ИСПРАВЛЕННОЕ (FORM DATA)
// ============================================

function createCabin() {
    var form = document.getElementById('createCabinForm');
    var result = document.getElementById('cabinResult');
    var fd = new FormData(form);
    
    var roomId = fd.get('room_id');
    var number = fd.get('number');
    var classType = fd.get('class_type');
    var maxOccupancy = fd.get('max_occupancy') || 2;
    
    console.log('📦 Creating cabin:', { roomId, number, classType, maxOccupancy });
    
    if (!roomId || !number || !classType) {
        showResult('cabinResult', 'Fill all fields!', 'error');
        return;
    }
    
    var btn = form.querySelector('button');
    btn.disabled = true;
    btn.textContent = '⏳...';
    result.style.display = 'none';
    
    // ОТПРАВЛЯЕМ КАК FORM DATA (а не JSON!)
    var formData = new FormData();
    formData.append('room_id', roomId);
    formData.append('number', number);
    formData.append('class_type', classType);
    formData.append('max_occupancy', maxOccupancy);
    
    fetch(API_URL + '/cabins', {
        method: 'POST',
        body: formData  // <-- ВАЖНО: FormData!
    })
    .then(function(response) {
        if (!response.ok) {
            return response.json().then(function(e) {
                console.error('❌ Error response:', e);
                throw new Error(e.detail || 'Error creating cabin');
            });
        }
        return response.json();
    })
    .then(function(data) {
        console.log('✅ Cabin created:', data);
        showResult('cabinResult', '✅ Cabin created!', 'success');
        form.reset();
        loadCabins();
    })
    .catch(function(error) {
        console.error('❌ Error:', error);
        showResult('cabinResult', '❌ ' + error.message, 'error');
    })
    .finally(function() {
        btn.disabled = false;
        btn.textContent = '➕ Create Cabin';
    });
}

function deleteRoom(id) {
    if (!confirm('Delete this room?')) return;
    fetch(API_URL + '/rooms/' + id, { method: 'DELETE' })
        .then(function() { loadRooms(); loadRoomSelect(); })
        .catch(function() { alert('Error'); });
}

function deleteCabin(id) {
    if (!confirm('Delete this cabin?')) return;
    fetch(API_URL + '/cabins/' + id, { method: 'DELETE' })
        .then(function() { loadCabins(); })
        .catch(function() { alert('Error'); });
}

function showResult(elId, msg, type) {
    var el = document.getElementById(elId);
    el.textContent = msg;
    el.className = 'result-message ' + type;
    el.style.display = 'block';
}