self.addEventListener('install', event => {
    self.skipWaiting();
});

self.addEventListener('activate', event => {
    // Clean up old caches if any
});

self.addEventListener('message', event => {
    if (event.data && event.data.type === 'scheduleNotification') {
        const { title, options, delay } = event.data.payload;
        setTimeout(() => {
            self.registration.showNotification(title, options);
        }, delay);
    }
});