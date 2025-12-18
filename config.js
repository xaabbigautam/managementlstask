// ============================================
// Configuration for Sync System
// ============================================

// Google Sheets Configuration
const GOOGLE_SHEETS_CONFIG = {
    // Your Google Sheet ID (you'll create this)
    SHEET_ID: '1A3XOF4LPG_GgDvtN7KjgG3pCFmPF5hKnhJfm4ztOz7Y', // Example - you need to create your own
    API_KEY: 'AIzaSyCTgUz_0nkmXpwmL3CpWXK74og3go4ipzk', // Same as Firebase key
    SHEET_NAME: 'tasks'
};

// Sync Configuration
const SYNC_CONFIG = {
    SYNC_INTERVAL: 30000, // Sync every 30 seconds
    MAX_RETRIES: 3,
    RETRY_DELAY: 5000
};

// App Configuration
const APP_CONFIG = {
    APP_NAME: 'Greenfield Landscaping',
    VERSION: '2.0',
    STORAGE_KEY: 'greenfield_landscaping_v2'
};

// Export configurations
window.CONFIG = {
    GOOGLE_SHEETS_CONFIG,
    SYNC_CONFIG,
    APP_CONFIG
};