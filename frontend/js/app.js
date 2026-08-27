const API_URL_NODE = 'http://localhost:3000/api';
const API_URL_PYTHON = 'http://localhost:8000';
let currentUser = null;
let currentUserId = null;
let token = null;
let currentChannelId = 1;

let authMode = 'login'; // 'login' or 'register'

// Iniciar con Login/Registro
window.onload = () => {
    // Session preservation
    const savedToken = sessionStorage.getItem('token');
    const savedUserId = sessionStorage.getItem('currentUserId');
    const savedUser = sessionStorage.getItem('currentUser');
    
    if (savedToken && savedUserId && savedUser) {
        token = savedToken;
        currentUserId = savedUserId;
        currentUser = savedUser;
        showApp();
    } else {
        document.getElementById('auth-view').style.display = 'flex';
        document.getElementById('app').style.display = 'none';
        document.getElementById('navbar').style.display = 'none';
    }
};

function toggleAuthMode() {
    authMode = authMode === 'login' ? 'register' : 'login';
    const title = document.querySelector('.auth-header h2');
    const subtitle = document.getElementById('auth-subtitle');
    const submitBtn = document.getElementById('auth-submit-btn');
    const toggleText = document.getElementById('auth-toggle-text');
    const toggleLink = document.querySelector('.auth-footer a');
    const errorBox = document.getElementById('auth-error');
    
    errorBox.style.display = 'none';

    if (authMode === 'login') {
        title.innerText = 'Bienvenido a Workspace';
        subtitle.innerText = 'Ingresa a tu cuenta para continuar';
        submitBtn.innerText = 'Iniciar Sesión';
        toggleText.innerText = '¿No tienes cuenta?';
        toggleLink.innerText = 'Regístrate aquí';
    } else {
        title.innerText = 'Crear Cuenta';
        subtitle.innerText = 'Regístrate para unirte al workspace';
        submitBtn.innerText = 'Registrarse';
        toggleText.innerText = '¿Ya tienes cuenta?';
        toggleLink.innerText = 'Inicia sesión';
    }
}

function submitAuth() {
    const user = document.getElementById('auth-user').value.trim();
    const pass = document.getElementById('auth-pass').value.trim();
    const errorBox = document.getElementById('auth-error');
    
    if (!user || !pass) {
        errorBox.innerText = 'Ambos campos son obligatorios';
        errorBox.style.display = 'block';
        return;
    }
    
    errorBox.style.display = 'none';
    handleAuth(authMode, user, pass);
}
// Replaced by new HTML form logic

async function handleAuth(action, name, password) {
    try {
        const endpoint = action === 'login' ? '/auth/login' : '/auth/register';
        const res = await fetch(`${API_URL_NODE}${endpoint}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, password, role: 'miembro' })
        });
        
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Error en autenticación');
        
        token = data.tokens ? data.tokens.accessToken : data.accessToken;
        currentUser = name;
        currentUserId = data.user.id;
        
        sessionStorage.setItem('token', token);
        sessionStorage.setItem('currentUserId', currentUserId);
        sessionStorage.setItem('currentUser', currentUser);
        
        Swal.fire({
            icon: 'success',
            title: action === 'login' ? '¡Sesión Iniciada!' : '¡Registrado con éxito!',
            timer: 1500,
            showConfirmButton: false
        }).then(() => {
            showApp();
        });
        
    } catch (err) {
        const errorBox = document.getElementById('auth-error');
        if (errorBox) {
            errorBox.innerText = err.message;
            errorBox.style.display = 'block';
        } else {
            Swal.fire('Error', err.message, 'error');
        }
    }
}

function showApp() {
    document.getElementById('auth-view').style.display = 'none';
    document.getElementById('navbar').style.display = 'flex';
    document.getElementById('app').style.display = 'grid';
    document.getElementById('user-display').innerText = `Hola, ${currentUser}`;
    
    loadUsers();
    // Real-time polling
    setInterval(() => {
        loadMessages();
        loadUsers();
    }, 3000);
}

function logout() {
    sessionStorage.clear();
    if (!currentUserId) {
        location.reload();
        return;
    }
    fetch(`${API_URL_NODE}/auth/logout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: currentUserId })
    }).then(() => {
        location.reload();
    }).catch(err => {
        console.error(err);
        location.reload();
    });
}

async function loadMessages() {
    if (!currentChannelId || !token) return;
    try {
        const res = await fetch(`${API_URL_NODE}/messages/${currentChannelId}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (!res.ok) throw new Error('Error cargando mensajes');
        const messages = await res.json();
        
        const container = document.getElementById('chat-messages');
        
        // Evitar el parpadeo redibujando solo si hay cambios en la longitud o el contenido
        // Una manera sencilla es crear un string y comparar.
        let newHtml = '';
        if (messages.length === 0) {
            newHtml = '<div class="empty-state">Envía un mensaje para comenzar...</div>';
        } else {
            messages.forEach(msg => {
                const isMine = msg.sender === currentUser;
                const cls = isMine ? 'message mine' : 'message other';
                const prefix = isMine ? '' : `<b>${msg.sender}:</b> `;
                let actions = '';
                if (isMine) {
                    actions = `
                    <div class="msg-actions">
                        <button onclick="editMessage(${msg.id}, '${msg.content.replace(/'/g, "\\'")}')">✎</button>
                        <button onclick="deleteMessage(${msg.id})">🗑</button>
                    </div>`;
                }
                newHtml += `<div class="${cls}">${prefix}${msg.content}${actions}</div>`;
            });
        }

        if (container.innerHTML !== newHtml) {
            container.innerHTML = newHtml;
            container.scrollTop = container.scrollHeight;
        }
    } catch(err) {
        console.error(err);
    }
}

async function editMessage(id, oldContent) {
    const newContent = prompt("Edita tu mensaje:", oldContent);
    if (!newContent || newContent === oldContent) return;
    
    try {
        const res = await fetch(`${API_URL_NODE}/messages/${id}`, {
            method: 'PUT',
            headers: { 
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ content: newContent })
        });
        if (!res.ok) throw new Error('Error al editar');
        await loadMessages();
    } catch(e) {
        console.error(e);
        alert('No se pudo editar el mensaje');
    }
}

async function deleteMessage(id) {
    if (!confirm('¿Seguro que quieres borrar este mensaje?')) return;
    
    try {
        const res = await fetch(`${API_URL_NODE}/messages/${id}`, {
            method: 'DELETE',
            headers: { 
                'Authorization': `Bearer ${token}`
            }
        });
        if (!res.ok) throw new Error('Error al borrar');
        await loadMessages();
    } catch(e) {
        console.error(e);
        alert('No se pudo borrar el mensaje');
    }
}

async function loadUsers() {
    try {
        const res = await fetch(`${API_URL_NODE}/users`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (!res.ok) return;
        const users = await res.json();
        
        const container = document.getElementById('channel-list');
        // Store current HTML to prevent unnecessary DOM redraws and flicker
        let newHtml = '';
        users.forEach(u => {
            const isActive = currentTargetUserId === u.id ? 'active' : '';
            newHtml += `<li class="${isActive}" onclick="startDirectChat(${u.id}, this)">${u.name}</li>`;
        });
        
        if (container.innerHTML !== newHtml) {
            container.innerHTML = newHtml;
        }
    } catch(err) {
        console.error(err);
    }
}

let currentTargetUserId = null;

async function startDirectChat(targetUserId, element) {
    currentTargetUserId = targetUserId;
    try {
        // Update active class
        const items = document.querySelectorAll('#channel-list li');
        items.forEach(el => el.classList.remove('active'));
        element.classList.add('active');

        document.getElementById('chat-messages').innerHTML = '<div class="empty-state">Creando/cargando chat...</div>';

        // Obtener o crear canal
        const res = await fetch(`${API_URL_NODE}/channels/direct`, {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ targetUserId })
        });
        const data = await res.json();
        
        currentChannelId = data.channelId;
        loadMessages();
    } catch(err) {
        console.error(err);
    }
}

async function sendMessage() {
    const input = document.getElementById('message-input');
    const text = input.value;
    if(!text || !token || !currentChannelId) return;
    
    // Optimistic UI Update
    input.value = '';

    try {
        const res = await fetch(`${API_URL_NODE}/messages`, {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ channelId: currentChannelId, content: text })
        });
        if (!res.ok) {
            const data = await res.json();
            throw new Error(data.error || 'Error enviando mensaje');
        }
        await loadMessages();
    } catch (error) {
        console.error(error);
        appendHtml('chat-messages', `<div class="empty-state" style="color: #ef4444;">Error al enviar el mensaje</div>`);
    }
}

async function askCopilot() {
    const input = document.getElementById('bot-input');
    const text = input.value;
    if(!text) return;

    appendHtml('bot-messages', `<div class="message mine" style="background-color: var(--ai-color);"><b>Tú:</b> ${text}</div>`);
    input.value = '';

    try {
        const res = await fetch(`${API_URL_PYTHON}/ask`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ question: text, channel_id: currentChannelId, user_id: currentUserId })
        });
        const data = await res.json();
        
        if (data.answer) {
            appendHtml('bot-messages', `<div class="message copilot"><b>Bot:</b> ${data.answer}</div>`);
        } else {
            throw new Error('Sin respuesta');
        }
    } catch (err) {
        console.error(err);
        appendHtml('bot-messages', `<div class="message copilot" style="border-color: #ef4444; color: #ef4444;">Error conectando con la IA</div>`);
    }
}

function appendHtml(containerId, htmlString) {
    const container = document.getElementById(containerId);
    container.insertAdjacentHTML('beforeend', htmlString);
    container.scrollTop = container.scrollHeight;
}
