// ============================================
// PROMETHEUS VOYAGE - REGISTRATION
// ============================================

var API_URL = 'http://localhost:8000/api';
var cropper = null;
var croppedFile = null;

document.addEventListener('DOMContentLoaded', function() {
    var form = document.getElementById('registerForm');
    var successMsg = document.getElementById('successMessage');
    var errorMsg = document.getElementById('errorMessage');
    var classSelect = document.getElementById('class');
    var cabinSelect = document.getElementById('cabin');
    var cabinGroup = document.getElementById('cabinGroup');
    var cabinInfo = document.getElementById('cabinInfo');
    var cabinInfoText = document.getElementById('cabinInfoText');
    var cabinOwnerInput = document.getElementById('cabinOwnerInput');
    var cabinOwnerEmail = document.getElementById('cabinOwnerEmail');

    // ============================================
    // ЗАГРУЗКА КАЮТ
    // ============================================

    classSelect.addEventListener('change', function() {
        var classType = this.value;
        
        if (classType === 'crew') {
            cabinGroup.style.display = 'none';
            cabinSelect.innerHTML = '<option value="">Select a cabin...</option>';
            return;
        }
        
        if (classType && classType !== '') {
            cabinGroup.style.display = 'block';
            loadCabins(classType);
        } else {
            cabinGroup.style.display = 'none';
            cabinSelect.innerHTML = '<option value="">Select a cabin...</option>';
        }
    });

    cabinSelect.addEventListener('change', function() {
        var cabinId = this.value;
        var selectedOption = this.options[this.selectedIndex];
        
        if (!cabinId) {
            cabinInfo.style.display = 'none';
            cabinOwnerInput.style.display = 'none';
            return;
        }
        
        var available = parseInt(selectedOption.dataset.available) || 0;
        var currentOcc = parseInt(selectedOption.dataset.current) || 0;
        
        cabinInfo.style.display = 'block';
        cabinOwnerInput.style.display = 'none';
        
        if (available > 0 && currentOcc === 0) {
            cabinInfoText.textContent = '✅ ' + available + ' spot(s) available • First come, first served';
            cabinInfoText.style.color = '#4ade80';
        } else if (available > 0 && currentOcc > 0) {
            cabinInfoText.textContent = '🟡 ' + available + ' spot(s) available • ' + currentOcc + ' passenger(s) already here';
            cabinInfoText.style.color = '#fbbf24';
            cabinOwnerInput.style.display = 'block';
            
            fetch(API_URL + '/cabins/' + cabinId + '/owner')
                .then(function(response) { return response.json(); })
                .then(function(data) {
                    if (data.owner_email) {
                        cabinOwnerEmail.placeholder = 'Enter owner email (' + data.owner_email + ')';
                    }
                })
                .catch(function() {});
        } else {
            cabinInfoText.textContent = '❌ This cabin is full';
            cabinInfoText.style.color = '#ef4444';
        }
    });

    function loadCabins(classType) {
        cabinSelect.innerHTML = '<option value="">Loading cabins...</option>';
        cabinSelect.disabled = true;
        
        fetch(API_URL + '/cabins/class/' + classType)
            .then(function(response) { return response.json(); })
            .then(function(cabins) {
                cabinSelect.innerHTML = '<option value="">Select a cabin...</option>';
                cabinSelect.disabled = false;
                
                if (cabins.length === 0) {
                    cabinSelect.innerHTML = '<option value="">No cabins available</option>';
                    return;
                }
                
                cabins.forEach(function(cabin) {
                    var option = document.createElement('option');
                    option.value = cabin.id;
                    option.textContent = cabin.number + ' (' + cabin.available + '/' + cabin.max_occupancy + ') — ' + cabin.room_name;
                    option.dataset.available = cabin.available;
                    option.dataset.max = cabin.max_occupancy;
                    option.dataset.current = cabin.current_occupancy;
                    option.dataset.owner = cabin.owner_id || '';
                    cabinSelect.appendChild(option);
                });
            })
            .catch(function() {
                cabinSelect.innerHTML = '<option value="">Error loading cabins</option>';
                cabinSelect.disabled = false;
            });
    }

    // ============================================
    // ОТПРАВКА ФОРМЫ
    // ============================================

    form.addEventListener('submit', function(e) {
        e.preventDefault();
        errorMsg.style.display = 'none';
        
        if (!croppedFile) {
            showError('Please upload and crop an avatar image!');
            return;
        }
        
        var firstName = document.getElementById('firstName').value.trim();
        var lastName = document.getElementById('lastName').value.trim();
        var email = document.getElementById('email').value.trim();
        var password = document.getElementById('password').value;
        var birthDate = document.getElementById('birthDate').value;
        var classType = document.getElementById('class').value;
        var cabinId = document.getElementById('cabin').value || null;
        var passwordConfirm = document.getElementById('passwordConfirm').value;
        
        console.log('📝 Form data:', { firstName, lastName, email, birthDate, classType, cabinId });
        
        // Валидация
        if (!firstName || !lastName || !email || !password || !birthDate || !classType) {
            showError('Please fill in all required fields!');
            return;
        }
        
        if (classType !== 'crew' && !cabinId) {
            showError('Please select a cabin!');
            return;
        }
        
        if (password.length < 8) {
            showError('Password must be at least 8 characters');
            return;
        }
        if (password !== passwordConfirm) {
            showError('Passwords do not match');
            return;
        }
        
        var birthDateObj = new Date(birthDate);
        var today = new Date();
        var age = today.getFullYear() - birthDateObj.getFullYear();
        var monthDiff = today.getMonth() - birthDateObj.getMonth();
        if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDateObj.getDate())) {
            age--;
        }
        if (age < 16) {
            showError('You must be at least 16 years old');
            return;
        }
        
        // Проверка владельца каюты
        var selectedOption = cabinSelect.options[cabinSelect.selectedIndex];
        var currentOcc = parseInt(selectedOption?.dataset?.current || 0);
        
        if (currentOcc > 0 && classType !== 'crew') {
            var ownerEmail = cabinOwnerEmail.value.trim();
            if (!ownerEmail) {
                showError('Please enter the cabin owner\'s email');
                return;
            }
            
            fetch(API_URL + '/cabins/' + cabinId + '/owner')
                .then(function(response) { return response.json(); })
                .then(function(data) {
                    if (data.owner_email && data.owner_email !== ownerEmail) {
                        showError('Invalid owner email');
                        return;
                    }
                    submitRegistration();
                })
                .catch(function() {
                    showError('Error verifying owner email');
                });
            return;
        }
        
        submitRegistration();
    });
    
    function submitRegistration() {
        var formData = new FormData(document.getElementById('registerForm'));
        if (croppedFile) {
            formData.append('avatar', croppedFile);
        }
        
        var submitBtn = document.querySelector('.submit-btn');
        submitBtn.disabled = true;
        submitBtn.innerHTML = '⏳ REGISTERING...';
        
        console.log('📤 Sending FormData');
        
        fetch(API_URL + '/users/register', {
            method: 'POST',
            body: formData
        })
        .then(function(response) {
            if (!response.ok) {
                return response.json().then(function(err) {
                    throw new Error(err.detail || 'Registration error');
                });
            }
            return response.json();
        })
        .then(function() {
            document.getElementById('registerForm').style.display = 'none';
            document.getElementById('successMessage').style.display = 'block';
            var nameEl = document.querySelector('#successMessage h3');
            nameEl.textContent = 'Welcome aboard, ' + document.getElementById('firstName').value + ' ' + document.getElementById('lastName').value + '!';
        })
        .catch(function(error) {
            showError('Error: ' + error.message);
            submitBtn.disabled = false;
            submitBtn.innerHTML = '🚢 REGISTER';
        });
    }
});

// ============================================
// КРОППЕР
// ============================================

function openCropper(input) {
    if (input.files && input.files[0]) {
        var reader = new FileReader();
        reader.onload = function(e) {
            document.getElementById('cropperImage').src = e.target.result;
            document.getElementById('cropperModal').style.display = 'flex';
            
            setTimeout(function() {
                if (cropper) cropper.destroy();
                cropper = new Cropper(document.getElementById('cropperImage'), {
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
                });
            }, 100);
        };
        reader.readAsDataURL(input.files[0]);
    }
}

function closeCropper() {
    document.getElementById('cropperModal').style.display = 'none';
    if (cropper) { cropper.destroy(); cropper = null; }
    document.getElementById('avatarInput').value = '';
}

function rotateCropper(degrees) {
    if (cropper) cropper.rotate(degrees);
}

function resetCropper() {
    if (cropper) cropper.reset();
}

function cropAndConfirm() {
    if (!cropper) return;
    var canvas = cropper.getCroppedCanvas({ width: 200, height: 200 });
    canvas.toBlob(function(blob) {
        croppedFile = new File([blob], 'avatar.png', { type: 'image/png' });
        document.getElementById('avatarPreview').innerHTML = '<img src="' + URL.createObjectURL(croppedFile) + '" alt="Avatar">';
        closeCropper();
    }, 'image/png');
}

function showError(message) {
    var el = document.getElementById('errorMessage');
    el.textContent = '❌ ' + message;
    el.style.display = 'block';
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

// Глобальный доступ
window.openCropper = openCropper;
window.closeCropper = closeCropper;
window.rotateCropper = rotateCropper;
window.resetCropper = resetCropper;
window.cropAndConfirm = cropAndConfirm;