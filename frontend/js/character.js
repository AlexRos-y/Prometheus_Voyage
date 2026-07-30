// ============================================
// PROMETHEUS VOYAGE - CHARACTER PROFILE
// ============================================

var API_URL = 'http://localhost:8000/api';

// ============================================
// КРОППЕР — ГЛОБАЛЬНЫЕ ПЕРЕМЕННЫЕ
// ============================================

var cropper = null;
var croppedFile = null;
var isEditMode = false;

// ============================================
// ИНИЦИАЛИЗАЦИЯ
// ============================================

document.addEventListener('DOMContentLoaded', function() {
    var params = new URLSearchParams(window.location.search);
    var id = params.get('id');
    if (!id) {
        window.location.href = '../pages/passengers_list.html';
        return;
    }
    loadCharacter(id);
});

// ============================================
// ЗАГРУЗКА ПЕРСОНАЖА
// ============================================

function loadCharacter(id) {
    var container = document.getElementById('characterProfile');
    container.innerHTML = '<div class="loading">⏳ Loading...</div>';
    
    fetch(API_URL + '/users/' + id)
        .then(function(response) {
            if (!response.ok) throw new Error('Character not found');
            return response.json();
        })
        .then(function(data) {
            renderCharacter(data);
        })
        .catch(function(error) {
            container.innerHTML = 
                '<div class="empty-state">' +
                    '<span class="icon">❌</span>' +
                    '<p>' + error.message + '</p>' +
                    '<a href="../pages/passengers_list.html" class="gold-btn" style="margin-top:20px;">Back to list</a>' +
                '</div>';
        });
}

// ============================================
// ОТОБРАЖЕНИЕ ПЕРСОНАЖА
// ============================================

function renderCharacter(p) {
    var container = document.getElementById('characterProfile');
    var titleLabel = p.title || '';
    var classLabel = getClassLabel(p.class_type);
    var classBadge = getClassBadgeClass(p.class_type);
    var birthDate = new Date(p.birth_date).toLocaleDateString('en-US', {
        day: 'numeric', month: 'long', year: 'numeric'
    });
    var id = String(p.id).padStart(6, '0');
    
    // Аватарка — показываем заглушку, потом загрузим
    var avatarHtml = '<span class="character-avatar-icon">🧑</span>';
    
    var html = 
        '<div class="character-header">' +
            '<div class="character-avatar" id="characterAvatar">' + avatarHtml + '</div>' +
            '<div class="character-info">' +
                '<div class="character-title-label">' + titleLabel + '</div>' +
                '<div class="character-full-name">' + p.first_name + ' ' + p.last_name + '</div>' +
                '<div class="character-class-badge ' + classBadge + '">' + classLabel + '</div>' +
            '</div>' +
        '</div>' +
        
        '<div class="character-details">' +
            '<div class="character-detail">' +
                '<span class="label">📧 Email</span>' +
                '<span class="value">' + p.email + '</span>' +
            '</div>' +
            '<div class="character-detail">' +
                '<span class="label">📅 Date of Birth</span>' +
                '<span class="value">' + birthDate + '</span>' +
            '</div>' +
            '<div class="character-detail">' +
                '<span class="label">🚢 Class</span>' +
                '<span class="value">' + classLabel + '</span>' +
            '</div>' +
            '<div class="character-detail">' +
                '<span class="label">📋 ID</span>' +
                '<span class="value">#' + id + '</span>' +
            '</div>' +
        '</div>' +
        
        '<div class="character-bio">' +
            '<span class="label">📖 Biography</span>' +
            '<div class="text">' + (p.bio || 'No bio yet') + '</div>' +
        '</div>' +
        
        '<div class="character-actions">' +
            '<button onclick="showEditForm(' + p.id + ')" class="gold-btn edit">✎ EDIT</button>' +
            '<button onclick="deleteCharacter(' + p.id + ')" class="gold-btn danger">🗑 DELETE</button>' +
            '<a href="../pages/passengers_list.html" class="gold-btn">← BACK</a>' +
        '</div>' +
        
        // EDIT FORM
        '<div id="editForm" class="character-edit-form" style="display:none;">' +
            '<div class="edit-form-container">' +
                '<h3>✎ EDIT CHARACTER</h3>' +
                '<form id="editCharacterForm" onsubmit="saveCharacter(event, ' + p.id + ')">' +
                    
                    // Avatar Upload
                    '<div class="form-group avatar-group">' +
                        '<label>Avatar</label>' +
                        '<div class="avatar-upload">' +
                            '<div class="avatar-preview" id="editAvatarPreview">' +
                                '<span class="avatar-placeholder">📷</span>' +
                            '</div>' +
                            '<div class="file-input-wrapper">' +
                                '<input type="file" id="editAvatarInput" accept="image/*" onchange="openEditCropper(this)">' +
                                '<div class="file-input-label">' +
                                    '<span class="icon">🖼</span> Upload photo' +
                                '</div>' +
                            '</div>' +
                        '</div>' +
                        '<small class="password-hint">Recommended: square image (200×200 pixels) — you can crop it</small>' +
                    '</div>' +
                    
                    '<div class="form-group">' +
                        '<label for="editTitle">Title</label>' +
                        '<input type="text" id="editTitle" name="title" class="form-control" value="' + (p.title || '') + '" placeholder="e.g. Captain, Sir, Dr.">' +
                    '</div>' +
                    
                    '<div class="form-row">' +
                        '<div class="form-group">' +
                            '<label for="editFirstName">First Name <span class="required">*</span></label>' +
                            '<input type="text" id="editFirstName" name="first_name" class="form-control" value="' + p.first_name + '" required>' +
                        '</div>' +
                        '<div class="form-group">' +
                            '<label for="editLastName">Last Name <span class="required">*</span></label>' +
                            '<input type="text" id="editLastName" name="last_name" class="form-control" value="' + p.last_name + '" required>' +
                        '</div>' +
                    '</div>' +
                    
                    '<div class="form-group">' +
                        '<label for="editEmail">Email <span class="required">*</span></label>' +
                        '<input type="email" id="editEmail" name="email" class="form-control" value="' + p.email + '" required>' +
                    '</div>' +
                    
                    '<div class="form-row">' +
                        '<div class="form-group">' +
                            '<label for="editBirthDate">Date of Birth <span class="required">*</span></label>' +
                            '<input type="date" id="editBirthDate" name="birth_date" class="form-control" value="' + p.birth_date + '" required>' +
                        '</div>' +
                        '<div class="form-group">' +
                            '<label for="editClass">Class <span class="required">*</span></label>' +
                            '<select id="editClass" name="class_type" class="form-control" required>' +
                                '<option value="1" ' + (p.class_type === '1' ? 'selected' : '') + '>First Class</option>' +
                                '<option value="2" ' + (p.class_type === '2' ? 'selected' : '') + '>Tourist Class</option>' +
                                '<option value="3" ' + (p.class_type === '3' ? 'selected' : '') + '>Third Class</option>' +
                                '<option value="crew" ' + (p.class_type === 'crew' ? 'selected' : '') + '>Crew</option>' +
                            '</select>' +
                        '</div>' +
                    '</div>' +
                    
                    '<div class="form-group">' +
                        '<label for="editBio">Biography</label>' +
                        '<textarea id="editBio" name="bio" class="form-control" rows="4">' + (p.bio || '') + '</textarea>' +
                    '</div>' +
                    
                    '<div class="form-group password-confirm">' +
                        '<label for="editPassword">Confirm Password <span class="required">*</span></label>' +
                        '<input type="password" id="editPassword" name="password" class="form-control" placeholder="Enter your password to confirm changes" required>' +
                        '<small class="password-hint">Password is required to confirm changes</small>' +
                    '</div>' +
                    
                    '<div class="form-actions">' +
                        '<button type="submit" class="gold-btn edit">💾 SAVE</button>' +
                        '<button type="button" onclick="hideEditForm()" class="gold-btn cancel">✕ CANCEL</button>' +
                    '</div>' +
                '</form>' +
            '</div>' +
        '</div>';
    
    container.innerHTML = html;
    
    // Загружаем аватарку после рендера
    loadAvatar(p.id);
}

// ============================================
// ЗАГРУЗКА АВАТАРКИ
// ============================================

function loadAvatar(userId) {
    fetch(API_URL + '/users/' + userId + '/avatar')
        .then(function(response) {
            if (response.ok) return response.json();
            return null;
        })
        .then(function(data) {
            if (data && data.avatar) {
                var avatarEl = document.getElementById('characterAvatar');
                if (avatarEl) {
                    avatarEl.innerHTML = '<img src="' + data.avatar + '" alt="Avatar" class="character-avatar-img">';
                }
                
                // Если форма редактирования открыта — обновляем превью
                var editPreview = document.getElementById('editAvatarPreview');
                if (editPreview) {
                    editPreview.innerHTML = '<img src="' + data.avatar + '" alt="Avatar">';
                }
            }
        })
        .catch(function() {});
}

// ============================================
// ПОКАЗАТЬ/СКРЫТЬ ФОРМУ РЕДАКТИРОВАНИЯ
// ============================================

window.showEditForm = function(id) {
    var form = document.getElementById('editForm');
    if (form) {
        form.style.display = 'block';
        form.scrollIntoView({ behavior: 'smooth', block: 'start' });
        console.log('✅ Edit form opened');
    } else {
        console.error('❌ Edit form not found!');
    }
};

window.hideEditForm = function() {
    var form = document.getElementById('editForm');
    if (form) {
        form.style.display = 'none';
        // Сбрасываем кроппер
        editCroppedFile = null;
        console.log('✅ Edit form closed');
    }
};

// ============================================
// КРОППЕР ДЛЯ РЕДАКТИРОВАНИЯ
// ============================================

var editCropper = null;
var editCroppedFile = null;

window.openEditCropper = function(input) {
    if (input.files && input.files[0]) {
        var reader = new FileReader();
        reader.onload = function(e) {
            var img = document.getElementById('cropperImage');
            img.src = e.target.result;
            
            var modal = document.getElementById('cropperModal');
            modal.style.display = 'flex';
            isEditMode = true;
            
            setTimeout(function() {
                if (editCropper) {
                    editCropper.destroy();
                    editCropper = null;
                }
                editCropper = new Cropper(img, {
                    aspectRatio: 1,
                    viewMode: 1,
                    dragMode: 'move',
                    autoCropArea: 0.8,
                    restore: false,
                    guides: true,
                    center: true,
                    highlight: false,
                    cropBoxMovable: true,
                    cropBoxResizable: true,
                    toggleDragModeOnDblclick: false,
                });
            }, 100);
        };
        reader.readAsDataURL(input.files[0]);
    }
};

window.closeCropper = function() {
    var modal = document.getElementById('cropperModal');
    modal.style.display = 'none';
    if (editCropper) {
        editCropper.destroy();
        editCropper = null;
    }
    var input = document.getElementById('editAvatarInput');
    if (input) input.value = '';
    isEditMode = false;
};

window.rotateCropper = function(degrees) {
    if (editCropper) {
        editCropper.rotate(degrees);
    }
};

window.resetCropper = function() {
    if (editCropper) {
        editCropper.reset();
    }
};

window.cropAndConfirm = function() {
    if (!editCropper) return;
    
    var canvas = editCropper.getCroppedCanvas({
        width: 200,
        height: 200,
        imageSmoothingEnabled: true,
        imageSmoothingQuality: 'high',
    });
    
    canvas.toBlob(function(blob) {
        editCroppedFile = new File([blob], 'avatar.png', { type: 'image/png' });
        
        var preview = document.getElementById('editAvatarPreview');
        if (preview) {
            preview.innerHTML = '<img src="' + URL.createObjectURL(editCroppedFile) + '" alt="Avatar">';
        }
        
        closeCropper();
    }, 'image/png');
};

// ============================================
// СОХРАНЕНИЕ ПЕРСОНАЖА (ИСПРАВЛЕННОЕ)
// ============================================

window.saveCharacter = function(event, id) {
    event.preventDefault();
    
    var form = document.getElementById('editCharacterForm');
    var formData = new FormData(form);
    
    // Проверяем обязательные поля
    var firstName = formData.get('first_name');
    var lastName = formData.get('last_name');
    var email = formData.get('email');
    var birthDate = formData.get('birth_date');
    var classType = formData.get('class_type');
    var password = formData.get('password');
    
    console.log('📝 Form data check:', {
        first_name: firstName,
        last_name: lastName,
        email: email,
        birth_date: birthDate,
        class_type: classType,
        password: password ? '***' : 'empty'
    });
    
    if (!firstName || !lastName || !email || !birthDate || !classType) {
        alert('❌ Please fill in all required fields!');
        return;
    }
    
    if (!password || password.length < 1) {
        alert('❌ Please enter your password to confirm changes!');
        return;
    }
    
    // Если есть обрезанная аватарка — добавляем
    if (editCroppedFile) {
        formData.append('avatar', editCroppedFile);
    }
    
    var submitBtn = form.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    submitBtn.textContent = '⏳ SAVING...';
    
    fetch(API_URL + '/users/' + id, {
        method: 'PUT',
        body: formData  // Отправляем FormData, а не JSON!
    })
    .then(function(response) {
        if (!response.ok) {
            return response.json().then(function(err) {
                var msg = err.detail || 'Error saving';
                if (typeof msg === 'object') msg = JSON.stringify(msg);
                throw new Error(msg);
            });
        }
        return response.json();
    })
    .then(function(data) {
        alert('✅ Changes saved!');
        // Обновляем текущего пользователя в сессии
        if (sessionStorage.getItem('gameUser')) {
            var user = JSON.parse(sessionStorage.getItem('gameUser'));
            if (user.id === id) {
                user.title = data.title || '';
                user.first_name = data.first_name;
                user.last_name = data.last_name;
                user.email = data.email;
                user.birth_date = data.birth_date;
                user.class_type = data.class_type;
                user.bio = data.bio;
                sessionStorage.setItem('gameUser', JSON.stringify(user));
            }
        }
        location.reload();
    })
    .catch(function(error) {
        alert('❌ Error: ' + error.message);
        submitBtn.disabled = false;
        submitBtn.textContent = '💾 SAVE';
    });
};

// ============================================
// УДАЛЕНИЕ ПЕРСОНАЖА
// ============================================

window.deleteCharacter = function(id) {
    if (!confirm('⚠️ Are you sure you want to delete this character?')) return;
    
    var password = prompt('🔐 Enter your password to confirm deletion:');
    if (!password) return;
    
    fetch(API_URL + '/users/' + id, {
        method: 'DELETE',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ password: password })
    })
    .then(function(response) {
        if (!response.ok) {
            return response.json().then(function(err) {
                var msg = err.detail || 'Error deleting';
                if (typeof msg === 'object') msg = JSON.stringify(msg);
                throw new Error(msg);
            });
        }
        return response.json();
    })
    .then(function() {
        alert('🗑 Character deleted');
        // Если удалили текущего пользователя — выходим
        if (sessionStorage.getItem('gameUser')) {
            var user = JSON.parse(sessionStorage.getItem('gameUser'));
            if (user.id === id) {
                sessionStorage.removeItem('gameUser');
            }
        }
        window.location.href = '../pages/passengers_list.html';
    })
    .catch(function(error) {
        alert('❌ Error: ' + error.message);
    });
};

// ============================================
// ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
// ============================================

function getClassLabel(classId) {
    var labels = {
        '1': 'First Class',
        '2': 'Tourist Class',
        '3': 'Third Class',
        'crew': 'Crew'
    };
    return labels[classId] || 'Unknown';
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

// ============================================
// ГЛОБАЛЬНЫЙ ДОСТУП ДЛЯ HTML
// ============================================

window.loadCharacter = loadCharacter;
window.showEditForm = window.showEditForm;
window.hideEditForm = window.hideEditForm;
window.openEditCropper = window.openEditCropper;
window.closeCropper = window.closeCropper;
window.rotateCropper = window.rotateCropper;
window.resetCropper = window.resetCropper;
window.cropAndConfirm = window.cropAndConfirm;
window.saveCharacter = window.saveCharacter;
window.deleteCharacter = window.deleteCharacter;