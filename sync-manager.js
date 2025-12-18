// ============================================
// Sync Manager - Handles all synchronization
// ============================================

class SyncManager {
    constructor() {
        this.isSyncing = false;
        this.lastSyncTime = null;
        this.pendingChanges = [];
        this.retryCount = 0;
        this.init();
    }

    init() {
        console.log("Sync Manager initialized");
        this.loadPendingChanges();
        this.startSyncInterval();
        this.setupNetworkListener();
    }

    setupNetworkListener() {
        window.addEventListener('online', () => {
            console.log("Network online - starting sync");
            this.syncAll();
        });

        window.addEventListener('offline', () => {
            console.log("Network offline - pausing sync");
        });
    }

    startSyncInterval() {
        setInterval(() => {
            if (navigator.onLine && !this.isSyncing) {
                this.syncAll();
            }
        }, CONFIG.SYNC_CONFIG.SYNC_INTERVAL);
    }

    loadPendingChanges() {
        const pending = localStorage.getItem('greenfield_pending_changes');
        if (pending) {
            this.pendingChanges = JSON.parse(pending);
            console.log(`Loaded ${this.pendingChanges.length} pending changes`);
        }
    }

    savePendingChanges() {
        localStorage.setItem('greenfield_pending_changes', JSON.stringify(this.pendingChanges));
    }

    async addTask(task) {
        // Add to local storage immediately
        const localTasks = JSON.parse(localStorage.getItem('greenfield_tasks') || '{}');
        localTasks[task.id] = task;
        localStorage.setItem('greenfield_tasks', JSON.stringify(localTasks));

        // Add to pending changes for sync
        this.pendingChanges.push({
            type: 'add',
            task: task,
            timestamp: Date.now()
        });
        this.savePendingChanges();

        // Try to sync immediately if online
        if (navigator.onLine) {
            await this.syncAll();
        }

        return true;
    }

    async updateTask(taskId, updates) {
        // Update in local storage
        const localTasks = JSON.parse(localStorage.getItem('greenfield_tasks') || '{}');
        if (localTasks[taskId]) {
            localTasks[taskId] = { ...localTasks[taskId], ...updates };
            localStorage.setItem('greenfield_tasks', JSON.stringify(localTasks));

            // Add to pending changes
            this.pendingChanges.push({
                type: 'update',
                taskId: taskId,
                updates: updates,
                timestamp: Date.now()
            });
            this.savePendingChanges();

            // Try to sync
            if (navigator.onLine) {
                await this.syncAll();
            }

            return true;
        }
        return false;
    }

    async deleteTask(taskId) {
        // Delete from local storage
        const localTasks = JSON.parse(localStorage.getItem('greenfield_tasks') || '{}');
        if (localTasks[taskId]) {
            delete localTasks[taskId];
            localStorage.setItem('greenfield_tasks', JSON.stringify(localTasks));

            // Add to pending changes
            this.pendingChanges.push({
                type: 'delete',
                taskId: taskId,
                timestamp: Date.now()
            });
            this.savePendingChanges();

            // Try to sync
            if (navigator.onLine) {
                await this.syncAll();
            }

            return true;
        }
        return false;
    }

    async syncAll() {
        if (this.isSyncing || !navigator.onLine) {
            return false;
        }

        this.isSyncing = true;
        console.log("Starting sync...");

        try {
            // Get all tasks from Google Sheets
            const remoteTasks = await this.fetchRemoteTasks();
            
            // Get local tasks
            const localTasks = JSON.parse(localStorage.getItem('greenfield_tasks') || '{}');
            
            // Merge tasks (remote wins on conflict)
            const mergedTasks = this.mergeTasks(localTasks, remoteTasks);
            
            // Save merged tasks
            localStorage.setItem('greenfield_tasks', JSON.stringify(mergedTasks));
            
            // Send pending changes to remote
            if (this.pendingChanges.length > 0) {
                await this.sendPendingChanges();
            }
            
            this.lastSyncTime = new Date();
            console.log("Sync completed successfully");
            
            // Trigger UI update
            window.dispatchEvent(new CustomEvent('syncComplete', { 
                detail: { tasks: mergedTasks } 
            }));
            
            return true;
            
        } catch (error) {
            console.error("Sync failed:", error);
            
            // Retry logic
            if (this.retryCount < CONFIG.SYNC_CONFIG.MAX_RETRIES) {
                this.retryCount++;
                setTimeout(() => this.syncAll(), CONFIG.SYNC_CONFIG.RETRY_DELAY);
            }
            
            return false;
            
        } finally {
            this.isSyncing = false;
        }
    }

    mergeTasks(localTasks, remoteTasks) {
        const merged = { ...remoteTasks };
        
        // Add local tasks that aren't in remote
        Object.entries(localTasks).forEach(([taskId, task]) => {
            if (!merged[taskId] || task.last_updated > (merged[taskId]?.last_updated || 0)) {
                merged[taskId] = task;
            }
        });
        
        return merged;
    }

    async fetchRemoteTasks() {
        try {
            const response = await fetch(
                `https://sheets.googleapis.com/v4/spreadsheets/${CONFIG.GOOGLE_SHEETS_CONFIG.SHEET_ID}/values/${CONFIG.GOOGLE_SHEETS_CONFIG.SHEET_NAME}?key=${CONFIG.GOOGLE_SHEETS_CONFIG.API_KEY}`
            );
            
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }
            
            const data = await response.json();
            return this.sheetDataToTasks(data.values || []);
            
        } catch (error) {
            console.error("Failed to fetch remote tasks:", error);
            return {};
        }
    }

    async sendPendingChanges() {
        const changesToSend = [...this.pendingChanges];
        const successfulChanges = [];
        
        for (const change of changesToSend) {
            try {
                await this.sendChangeToSheet(change);
                successfulChanges.push(change);
            } catch (error) {
                console.error("Failed to send change:", error, change);
            }
        }
        
        // Remove successful changes from pending
        this.pendingChanges = this.pendingChanges.filter(
            change => !successfulChanges.includes(change)
        );
        this.savePendingChanges();
    }

    async sendChangeToSheet(change) {
        // Convert change to sheet row format
        const row = this.changeToSheetRow(change);
        
        const response = await fetch(
            `https://sheets.googleapis.com/v4/spreadsheets/${CONFIG.GOOGLE_SHEETS_CONFIG.SHEET_ID}/values/${CONFIG.GOOGLE_SHEETS_CONFIG.SHEET_NAME}:append?valueInputOption=USER_ENTERED&key=${CONFIG.GOOGLE_SHEETS_CONFIG.API_KEY}`,
            {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    values: [row]
                })
            }
        );
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }
    }

    changeToSheetRow(change) {
        switch (change.type) {
            case 'add':
                const task = change.task;
                return [
                    task.id,
                    task.description,
                    task.zone,
                    task.requested_by,
                    task.requested_by_name,
                    task.requested_at,
                    task.status,
                    task.is_admin_request ? 'true' : 'false',
                    task.needs_approval ? 'true' : 'false',
                    task.photoBase64 || '',
                    task.assigned_to || '',
                    task.assigned_to_name || '',
                    task.is_urgent ? 'true' : 'false',
                    task.priority || 'normal',
                    task.department || '',
                    task.created_at,
                    task.last_updated || Date.now()
                ];
            
            case 'update':
                return ['UPDATE', change.taskId, JSON.stringify(change.updates), change.timestamp];
            
            case 'delete':
                return ['DELETE', change.taskId, change.timestamp];
            
            default:
                return [];
        }
    }

    sheetDataToTasks(rows) {
        if (rows.length <= 1) return {}; // Skip header row
        
        const tasks = {};
        
        // Skip header row (first row)
        for (let i = 1; i < rows.length; i++) {
            const row = rows[i];
            if (row[0] === 'DELETE') continue; // Skip deleted tasks
            
            const task = {
                id: row[0],
                description: row[1],
                zone: row[2],
                requested_by: row[3],
                requested_by_name: row[4],
                requested_at: row[5],
                status: row[6],
                is_admin_request: row[7] === 'true',
                needs_approval: row[8] === 'true',
                photoBase64: row[9] || null,
                assigned_to: row[10] || null,
                assigned_to_name: row[11] || null,
                is_urgent: row[12] === 'true',
                priority: row[13] || 'normal',
                department: row[14] || '',
                created_at: row[15],
                last_updated: parseInt(row[16]) || Date.now()
            };
            
            tasks[task.id] = task;
        }
        
        return tasks;
    }

    getSyncStatus() {
        return {
            isSyncing: this.isSyncing,
            lastSyncTime: this.lastSyncTime,
            pendingChanges: this.pendingChanges.length,
            isOnline: navigator.onLine
        };
    }
}

// Create global instance
window.syncManager = new SyncManager();