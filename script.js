// ============================================
// Landscaping Task Manager - Main Script
// ============================================

// Global Variables
let currentUser = null;
let tasks = {};
let isOnline = navigator.onLine;
let isAdmin = false;
let isSystemAdmin = false;
let currentUserEmail = "";
let currentUserName = "";

// Hardcoded Credentials (Full Database)
const credentials = {
    // Team Members
    'subash@teamlead.com': { 
        name: 'Subash Rai', 
        password: 'Subash@866', 
        role: 'team', 
        zone: 'Downtown',
        department: 'Landscaping'
    },
    'pawan@teamlead.com': { 
        name: 'Pawan Koirala', 
        password: 'Pawan@592', 
        role: 'team', 
        zone: 'Areesh/Green Team/PODs Indoor',
        department: 'Maintenance'
    },
    'sujan@teamlead.com': { 
        name: 'Sujan Subedi', 
        password: 'Sujan@576', 
        role: 'team', 
        zone: 'MUD IP',
        department: 'Irrigation'
    },
    'saroj@teamlead.com': { 
        name: 'Saroj Pokhrel', 
        password: 'Saroj@511', 
        role: 'team', 
        zone: 'PODs/VIP/RC/gate 5',
        department: 'VIP Services'
    },
    'taraknath@teamlead.com': { 
        name: 'Taraknath Sharma', 
        password: 'Tarak@593', 
        role: 'team', 
        zone: 'Golf Landscaping',
        department: 'Golf Course'
    },
    'ghadindra@teamlead.com': { 
        name: 'Ghadindra Chaulagain', 
        password: 'Ghadin@570', 
        role: 'team', 
        zone: 'Irrigation MUD/IP/POD/GATE 5',
        department: 'Irrigation'
    },
    'shambhu@teamlead.com': { 
        name: 'Shambhu Kumar Sah', 
        password: 'Shambhu@506', 
        role: 'team', 
        zone: 'Irrigation Areesh/Downtown',
        department: 'Irrigation'
    },
    'sunil@teamlead.com': { 
        name: 'Sunil Kumar Sah Sudi', 
        password: 'Sunil@583', 
        role: 'team', 
        zone: 'Palm Trees',
        department: 'Irrigation'
    },
    
    // Admins
    'admin@landscape.com': { 
        name: 'System Admin', 
        password: 'Landscape@2025', 
        role: 'system_admin',
        department: 'Management'
    },
    'victor@landscape.com': { 
        name: 'Victor AM', 
        password: 'Vic123', 
        role: 'admin',
        department: 'Management'
    },
    'james@landscape.com': { 
        name: 'James Manager', 
        password: 'Manager2025', 
        role: 'admin',
        department: 'Management'
    },
    'mike@landscape.com': { 
        name: 'Mike AM', 
        password: 'Michael123', 
        role: 'admin',
        department: 'Management'
    },
    'chhabi@landscape.com': { 
        name: 'Chhabi Admin', 
        password: 'Admin@2025', 
        role: 'system_admin',
        department: 'Management'
    }
};

// ============================================
// Core Initialization
// ============================================
document.addEventListener('DOMContentLoaded', async function() {
    console.log("Landscaping Task Manager initialized");
    setupNetworkListeners();
    setupServiceWorker();
    checkExistingLogin();
    await loadTasks();
    updateUI();
    
    // Start sync interval
    startSyncInterval();
});

function setupNetworkListeners() {
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    
    // Initial check
    isOnline = navigator.onLine;
}

async function handleOnline() {
    console.log("=== DEVICE IS NOW ONLINE ===");
    isOnline = true;
    showNotification('Back online - Syncing data...', 'success');
    updateSyncStatus();
    
    // Force sync when coming online
    if (window.syncManager) {
        await window.syncManager.syncAll();
    } else {
        await loadTasks();
    }
    
    updateUI();
}

function handleOffline() {
    console.log("=== DEVICE IS NOW OFFLINE ===");
    isOnline = false;
    showNotification('You are offline. Using local data.', 'warning');
    updateSyncStatus();
}

function setupServiceWorker() {
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('sw.js')
            .then(registration => {
                console.log('Service Worker registered:', registration);
            })
            .catch(error => {
                console.log('Service Worker registration failed:', error);
            });
    }
}

function checkExistingLogin() {
    const savedUser = localStorage.getItem('greenfield_user');
    if (savedUser) {
        try {
            const userData = JSON.parse(savedUser);
            currentUser = userData.name;
            currentUserEmail = userData.email;
            currentUserName = userData.name;
            isAdmin = userData.isAdmin || false;
            isSystemAdmin = userData.isSystemAdmin || false;
            console.log("User loaded from storage:", currentUser);
        } catch (e) {
            console.error("Error parsing saved user:", e);
            localStorage.removeItem('greenfield_user');
        }
    }
}

// ============================================
// Task Loading with Sync
// ============================================
async function loadTasks() {
    try {
        // Always load from local storage first (fast)
        const localTasks = JSON.parse(localStorage.getItem('greenfield_tasks') || '{}');
        tasks = localTasks;
        
        console.log(`Loaded ${Object.keys(tasks).length} tasks from local storage`);
        
        // If online and sync manager exists, sync with cloud
        if (isOnline && window.syncManager) {
            console.log("Syncing with cloud...");
            await window.syncManager.syncAll();
            
            // Reload after sync
            const syncedTasks = JSON.parse(localStorage.getItem('greenfield_tasks') || '{}');
            tasks = syncedTasks;
            console.log(`After sync: ${Object.keys(tasks).length} tasks`);
        }
        
    } catch (error) {
        console.error("Error loading tasks:", error);
        tasks = {};
    }
}

function startSyncInterval() {
    // Sync every 30 seconds when online
    setInterval(async () => {
        if (isOnline && window.syncManager && document.visibilityState === 'visible') {
            await window.syncManager.syncAll();
            await loadTasks();
            updateUI();
        }
    }, 30000);
}

// ============================================
// Login Functions (Unchanged)
// ============================================
async function teamLogin(email, password) {
    try {
        if (!email || !password) {
            showNotification("Please enter email and password", "error");
            return false;
        }
        
        const lowerEmail = email.toLowerCase().trim();
        
        if (!validateEmail(lowerEmail)) {
            showNotification("Please enter a valid email address", "error");
            return false;
        }
        
        const user = credentials[lowerEmail];
        
        if (!user) {
            showNotification("User not found", "error");
            return false;
        }
        
        if (user.password !== password) {
            showNotification("Incorrect password", "error");
            return false;
        }
        
        if (user.role !== 'team') {
            showNotification("Please use Admin Login for admin accounts", "error");
            return false;
        }
        
        return loginSuccess(user.name, lowerEmail, false, false, user);
    } catch (error) {
        console.error("Team login error:", error);
        showNotification("Login failed", "error");
        return false;
    }
}

async function adminLogin(email, password) {
    try {
        if (!email || !password) {
            showNotification("Please enter credentials", "error");
            return false;
        }
        
        const lowerEmail = email.toLowerCase().trim();
        
        if (!validateEmail(lowerEmail)) {
            showNotification("Please enter a valid email address", "error");
            return false;
        }
        
        const user = credentials[lowerEmail];
        
        if (!user) {
            showNotification("Admin not found", "error");
            return false;
        }
        
        if (user.password !== password) {
            showNotification("Incorrect password", "error");
            return false;
        }
        
        if (user.role === 'team') {
            showNotification("Please use Team Login for team accounts", "error");
            return false;
        }
        
        const isSysAdmin = user.role === 'system_admin';
        return loginSuccess(user.name, lowerEmail, true, isSysAdmin, user);
    } catch (error) {
        console.error("Admin login error:", error);
        showNotification("Login failed", "error");
        return false;
    }
}

function validateEmail(email) {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
}

function loginSuccess(name, email, isAdminFlag, isSystemAdminFlag, userData) {
    currentUser = name;
    currentUserEmail = email;
    currentUserName = name;
    isAdmin = isAdminFlag;
    isSystemAdmin = isSystemAdminFlag;
    
    const userInfo = {
        name: name,
        email: email,
        isAdmin: isAdminFlag,
        isSystemAdmin: isSystemAdminFlag,
        zone: userData.zone || '',
        department: userData.department || '',
        role: userData.role,
        timestamp: new Date().toISOString()
    };
    
    // Store in localStorage
    localStorage.setItem('greenfield_user', JSON.stringify(userInfo));
    
    showNotification(`Welcome ${name}!`, "success");
    
    // Redirect based on role
    setTimeout(() => {
        if (isAdminFlag) {
            window.location.href = 'admin.html';
        } else {
            window.location.href = 'team.html';
        }
    }, 500);
    
    return true;
}

// ============================================
// Task Management Functions (UPDATED FOR SYNC)
// ============================================
async function addTask(description, zone, photoFile = null, options = {}) {
    try {
        if (!currentUserEmail) {
            showNotification("Please login first", "error");
            return false;
        }
        
        if (!description || !zone) {
            showNotification("Please fill all required fields", "error");
            return false;
        }
        
        const taskId = 'task_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
        let photoBase64 = null;
        
        // Handle photo
        if (photoFile && photoFile.size > 0) {
            if (photoFile.size > 2 * 1024 * 1024) {
                showNotification("Image must be less than 2MB", "error");
                return false;
            }
            photoBase64 = await convertImageToBase64(photoFile);
        }
        
        const userInfo = JSON.parse(localStorage.getItem('greenfield_user') || '{}');
        const isAdminTask = isAdmin || options.is_admin_request;
        
        const taskData = {
            id: taskId,
            description: description.trim(),
            zone: zone,
            requested_by: currentUserEmail,
            requested_by_name: currentUserName || userInfo.name || 'Unknown',
            requested_at: new Date().toISOString(),
            status: isAdminTask ? 'approved' : 'pending',
            is_admin_request: isAdminTask,
            needs_approval: !isAdminTask,
            photoBase64: photoBase64,
            assigned_to: options.assigned_to || null,
            assigned_to_name: options.assigned_to_name || null,
            is_urgent: options.is_urgent || false,
            priority: options.is_urgent ? 'urgent' : 'normal',
            assigned_by: options.assigned_to ? currentUserName : null,
            assigned_at: options.assigned_to ? new Date().toISOString() : null,
            due_date: options.due_date || null,
            department: userInfo.department || 'Not specified',
            created_at: new Date().toISOString(),
            last_updated: Date.now()
        };
        
        // Use sync manager to add task
        if (window.syncManager) {
            await window.syncManager.addTask(taskData);
        } else {
            // Fallback to local storage
            const existingTasks = JSON.parse(localStorage.getItem('greenfield_tasks') || '{}');
            existingTasks[taskId] = taskData;
            localStorage.setItem('greenfield_tasks', JSON.stringify(existingTasks));
            tasks = existingTasks;
        }
        
        const message = isAdminTask ? 'Task created successfully!' : 'Task submitted for admin approval!';
        showNotification(message + (isOnline ? '' : ' (Will sync when online)'), "success");
        
        // Update UI
        updateUI();
        window.dispatchEvent(new CustomEvent('taskUpdate'));
        
        return true;
    } catch (error) {
        console.error("Error adding task:", error);
        showNotification("Failed to add task: " + error.message, "error");
        return false;
    }
}

async function createAdminTask(description, zone, photoFile = null, assignedTo = null, isUrgent = false) {
    const options = {
        is_admin_request: true,
        assigned_to: assignedTo,
        assigned_to_name: assignedTo ? getEmployeeName(assignedTo) : null,
        is_assigned: !!assignedTo,
        is_urgent: isUrgent,
        priority: isUrgent ? 'urgent' : 'normal',
        assigned_by: assignedTo ? currentUserName : null,
        assigned_at: assignedTo ? new Date().toISOString() : null
    };
    
    return await addTask(description, zone, photoFile, options);
}

async function createUrgentTask(description, zone, photoFile = null, assignedTo = null) {
    return await createAdminTask(description, zone, photoFile, assignedTo, true);
}

async function assignTask(taskId, employeeEmail, dueDate = null) {
    try {
        if (!isAdmin) {
            showNotification("Only admins can assign tasks", "error");
            return false;
        }
        
        if (!validateEmail(employeeEmail)) {
            showNotification("Please enter a valid email address", "error");
            return false;
        }
        
        const employeeName = getEmployeeName(employeeEmail);
        const task = tasks[taskId];
        
        if (!task) {
            showNotification("Task not found", "error");
            return false;
        }
        
        const updates = {
            assigned_to: employeeEmail,
            assigned_to_name: employeeName,
            assigned_by: currentUser,
            assigned_at: new Date().toISOString(),
            is_assigned: true,
            due_date: dueDate || null,
            last_updated: Date.now()
        };
        
        // Use sync manager to update task
        if (window.syncManager) {
            await window.syncManager.updateTask(taskId, updates);
        } else {
            // Fallback
            const updatedTask = { ...task, ...updates };
            const existingTasks = JSON.parse(localStorage.getItem('greenfield_tasks') || '{}');
            existingTasks[taskId] = updatedTask;
            localStorage.setItem('greenfield_tasks', JSON.stringify(existingTasks));
            tasks = existingTasks;
        }
        
        showNotification(`Task assigned to ${employeeName}` + (isOnline ? '' : ' (Will sync when online)'), "success");
        
        // Update UI
        updateUI();
        window.dispatchEvent(new CustomEvent('taskUpdate'));
        
        return true;
    } catch (error) {
        console.error("Error assigning task:", error);
        showNotification("Failed to assign task", "error");
        return false;
    }
}

async function approveTask(taskId, approvalNote = '') {
    try {
        if (!isAdmin) {
            showNotification("Only admins can approve tasks", "error");
            return false;
        }
        
        const task = tasks[taskId];
        if (!task) {
            showNotification("Task not found", "error");
            return false;
        }
        
        const updates = {
            status: 'approved',
            approved_by: currentUserEmail,
            approved_by_name: currentUserName,
            approved_at: new Date().toISOString(),
            needs_approval: false,
            last_updated: Date.now()
        };
        
        if (approvalNote) {
            updates.approval_note = approvalNote;
        }
        
        // Use sync manager to update task
        if (window.syncManager) {
            await window.syncManager.updateTask(taskId, updates);
        } else {
            // Fallback
            const updatedTask = { ...task, ...updates };
            const existingTasks = JSON.parse(localStorage.getItem('greenfield_tasks') || '{}');
            existingTasks[taskId] = updatedTask;
            localStorage.setItem('greenfield_tasks', JSON.stringify(existingTasks));
            tasks = existingTasks;
        }
        
        showNotification("Task approved!" + (approvalNote ? " (Note added)" : "") + (isOnline ? '' : ' (Will sync when online)'), "success");
        
        // Update UI
        updateUI();
        window.dispatchEvent(new CustomEvent('taskUpdate'));
        
        return true;
    } catch (error) {
        console.error("Error approving task:", error);
        showNotification("Failed to approve task", "error");
        return false;
    }
}

async function rejectTask(taskId, rejectionReason = '') {
    try {
        if (!isAdmin) {
            showNotification("Only admins can reject tasks", "error");
            return false;
        }
        
        const task = tasks[taskId];
        if (!task) {
            showNotification("Task not found", "error");
            return false;
        }
        
        const updates = {
            status: 'rejected',
            rejected_by: currentUserEmail,
            rejected_by_name: currentUserName,
            rejected_at: new Date().toISOString(),
            rejection_reason: rejectionReason,
            last_updated: Date.now()
        };
        
        // Use sync manager to update task
        if (window.syncManager) {
            await window.syncManager.updateTask(taskId, updates);
        } else {
            // Fallback
            const updatedTask = { ...task, ...updates };
            const existingTasks = JSON.parse(localStorage.getItem('greenfield_tasks') || '{}');
            existingTasks[taskId] = updatedTask;
            localStorage.setItem('greenfield_tasks', JSON.stringify(existingTasks));
            tasks = existingTasks;
        }
        
        showNotification("Task rejected" + (isOnline ? '' : ' (Will sync when online)'), "info");
        
        // Update UI
        updateUI();
        window.dispatchEvent(new CustomEvent('taskUpdate'));
        
        return true;
    } catch (error) {
        console.error("Error rejecting task:", error);
        showNotification("Failed to reject task", "error");
        return false;
    }
}

async function markTaskComplete(taskId) {
    try {
        const task = tasks[taskId];
        if (!task) {
            showNotification("Task not found", "error");
            return false;
        }
        
        const userInfo = JSON.parse(localStorage.getItem('greenfield_user') || '{}');
        
        const updates = {
            status: 'completed',
            completed_by: userInfo.email,
            completed_by_name: userInfo.name,
            completed_at: new Date().toISOString(),
            last_updated: Date.now()
        };
        
        // Use sync manager to update task
        if (window.syncManager) {
            await window.syncManager.updateTask(taskId, updates);
        } else {
            // Fallback
            const updatedTask = { ...task, ...updates };
            const existingTasks = JSON.parse(localStorage.getItem('greenfield_tasks') || '{}');
            existingTasks[taskId] = updatedTask;
            localStorage.setItem('greenfield_tasks', JSON.stringify(existingTasks));
            tasks = existingTasks;
        }
        
        showNotification('Task completed!' + (isOnline ? '' : ' (Will sync when online)'), 'success');
        
        // Update UI
        updateUI();
        window.dispatchEvent(new CustomEvent('taskUpdate'));
        
        return true;
    } catch (error) {
        console.error('Error marking task complete:', error);
        showNotification('Failed to mark task as complete', 'error');
        return false;
    }
}

async function cancelTask(taskId) {
    try {
        const task = tasks[taskId];
        if (!task) {
            showNotification('Task not found', 'error');
            return false;
        }
        
        const userInfo = JSON.parse(localStorage.getItem('greenfield_user') || '{}');
        
        if (task.requested_by !== userInfo.email && !isSystemAdmin) {
            showNotification('You can only cancel your own tasks', 'error');
            return false;
        }
        
        const updates = {
            status: 'cancelled',
            cancelled_by: userInfo.email,
            cancelled_at: new Date().toISOString(),
            last_updated: Date.now()
        };
        
        // Use sync manager to update task
        if (window.syncManager) {
            await window.syncManager.updateTask(taskId, updates);
        } else {
            // Fallback
            const updatedTask = { ...task, ...updates };
            const existingTasks = JSON.parse(localStorage.getItem('greenfield_tasks') || '{}');
            existingTasks[taskId] = updatedTask;
            localStorage.setItem('greenfield_tasks', JSON.stringify(existingTasks));
            tasks = existingTasks;
        }
        
        showNotification('Task cancelled!' + (isOnline ? '' : ' (Will sync when online)'), 'success');
        
        // Update UI
        updateUI();
        window.dispatchEvent(new CustomEvent('taskUpdate'));
        
        return true;
    } catch (error) {
        console.error('Error cancelling task:', error);
        showNotification('Failed to cancel task', 'error');
        return false;
    }
}

async function deleteTask(taskId) {
    try {
        if (!isSystemAdmin) {
            showNotification("Only system admin can delete tasks", "error");
            return false;
        }
        
        if (!confirm("Are you sure you want to delete this task from all devices?")) {
            return false;
        }
        
        // Use sync manager to delete task
        if (window.syncManager) {
            await window.syncManager.deleteTask(taskId);
        } else {
            // Fallback
            const existingTasks = JSON.parse(localStorage.getItem('greenfield_tasks') || '{}');
            delete existingTasks[taskId];
            localStorage.setItem('greenfield_tasks', JSON.stringify(existingTasks));
            tasks = existingTasks;
        }
        
        showNotification('Task deleted!' + (isOnline ? '' : ' (Will sync when online)'), 'success');
        
        // Update UI
        updateUI();
        window.dispatchEvent(new CustomEvent('taskUpdate'));
        
        return true;
    } catch (error) {
        console.error('Error deleting task:', error);
        showNotification('Failed to delete task', 'error');
        return false;
    }
}

// ============================================
// Utility Functions (Unchanged)
// ============================================
function convertImageToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

function showNotification(message, type = 'info') {
    // Remove existing notifications
    const existingNotifications = document.querySelectorAll('.notification');
    if (existingNotifications.length > 3) {
        existingNotifications[0].remove();
    }
    
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.innerHTML = `
        <i class="fas fa-${type === 'error' ? 'exclamation-circle' : 
                          type === 'success' ? 'check-circle' : 
                          type === 'warning' ? 'exclamation-triangle' : 'info-circle'}"></i>
        <span>${message}</span>
        <button onclick="this.parentElement.remove()" style="margin-left: auto; background: none; border: none; color: white; cursor: pointer;">
            <i class="fas fa-times"></i>
        </button>
    `;
    
    document.body.appendChild(notification);
    
    // Auto-remove after 5 seconds
    setTimeout(() => {
        if (notification.parentElement) {
            notification.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => {
                if (notification.parentElement) {
                    notification.remove();
                }
            }, 300);
        }
    }, 5000);
}

function updateStats() {
    const taskArray = Object.values(tasks || {});
    const stats = {
        'totalTasks': taskArray.length,
        'pendingTasks': taskArray.filter(t => t.status === 'pending').length,
        'approvedTasks': taskArray.filter(t => t.status === 'approved').length,
        'completedTasks': taskArray.filter(t => t.status === 'completed').length,
        'needsApprovalTasks': taskArray.filter(t => t.needs_approval && t.status === 'pending').length,
        'urgentTasks': taskArray.filter(t => t.is_urgent).length
    };
    
    Object.entries(stats).forEach(([id, value]) => {
        const element = document.getElementById(id);
        if (element) element.textContent = value;
    });
}

function updateSyncStatus() {
    const syncStatusElement = document.getElementById('syncStatusText');
    
    if (!syncStatusElement) return;
    
    if (isOnline) {
        if (window.syncManager) {
            const status = window.syncManager.getSyncStatus();
            if (status.isSyncing) {
                syncStatusElement.innerHTML = '<i class="fas fa-sync fa-spin"></i> Syncing...';
                syncStatusElement.style.color = '#ff9800';
            } else if (status.pendingChanges > 0) {
                syncStatusElement.innerHTML = `<i class="fas fa-cloud-upload-alt"></i> ${status.pendingChanges} pending`;
                syncStatusElement.style.color = '#ff9800';
            } else {
                syncStatusElement.innerHTML = '<i class="fas fa-wifi"></i> Online - Synced';
                syncStatusElement.style.color = '#4caf50';
            }
        } else {
            syncStatusElement.innerHTML = '<i class="fas fa-wifi"></i> Online';
            syncStatusElement.style.color = '#4caf50';
        }
    } else {
        syncStatusElement.innerHTML = '<i class="fas fa-wifi-slash"></i> Offline';
        syncStatusElement.style.color = '#c62828';
    }
}

function updateUI() {
    updateSyncStatus();
    updateStats();
    
    // Trigger page-specific updates
    setTimeout(() => {
        const path = window.location.pathname;
        const page = path.split('/').pop();
        
        if (page === 'team.html' && typeof window.renderCurrentTab === 'function') {
            window.renderCurrentTab();
        } else if (page === 'admin.html') {
            if (typeof window.updateAdminDashboard === 'function') window.updateAdminDashboard();
            if (typeof window.renderApprovalTasks === 'function') window.renderApprovalTasks();
            if (typeof window.filterTasks === 'function') window.filterTasks();
        }
    }, 100);
}

function logout() {
    // Clear user data
    currentUser = null;
    currentUserEmail = "";
    currentUserName = "";
    isAdmin = false;
    isSystemAdmin = false;
    
    // Clear user from localStorage
    localStorage.removeItem('greenfield_user');
    
    showNotification("Logged out successfully", "info");
    
    setTimeout(() => {
        window.location.href = 'index.html';
    }, 1000);
}

function getStatusIcon(status) {
    const icons = {
        'pending': 'clock',
        'approved': 'check-circle',
        'completed': 'flag-checkered',
        'cancelled': 'times-circle',
        'rejected': 'times-circle'
    };
    return icons[status] || 'question-circle';
}

function getEmployeeName(email) {
    if (!email) return null;
    
    if (credentials[email]) {
        return credentials[email].name;
    }
    
    return email;
}

function getAllTasks() {
    return Object.values(tasks || {});
}

async function refreshData() {
    await loadTasks();
    updateUI();
    showNotification("Data refreshed" + (isOnline ? ' from cloud' : ' from local cache'), "success");
}

function getAllEmployees() {
    return credentials;
}

// Listen for sync events
window.addEventListener('syncComplete', function(event) {
    console.log("Sync complete event received");
    tasks = event.detail.tasks || {};
    updateUI();
});

// ============================================
// Global Export
// ============================================
window.teamLogin = teamLogin;
window.adminLogin = adminLogin;
window.addTask = addTask;
window.createAdminTask = createAdminTask;
window.createUrgentTask = createUrgentTask;
window.assignTask = assignTask;
window.approveTask = approveTask;
window.rejectTask = rejectTask;
window.markTaskComplete = markTaskComplete;
window.cancelTask = cancelTask;
window.deleteTask = deleteTask;
window.showNotification = showNotification;
window.updateStats = updateStats;
window.updateSyncStatus = updateSyncStatus;
window.updateUI = updateUI;
window.logout = logout;
window.getStatusIcon = getStatusIcon;
window.validateEmail = validateEmail;
window.convertImageToBase64 = convertImageToBase64;
window.getAllTasks = getAllTasks;
window.getEmployeeName = getEmployeeName;
window.refreshData = refreshData;
window.getAllEmployees = getAllEmployees;

// Auto-update sync status
setInterval(updateSyncStatus, 5000);

// Initial update
setTimeout(updateSyncStatus, 1000);