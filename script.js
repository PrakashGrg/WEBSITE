document.addEventListener('DOMContentLoaded', () => {
    const categoryTabs = document.getElementById('category-tabs');
    const newItemButton = document.getElementById('new-item-button');
    let activeCategory = 'notes'; // Default category

    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('/sw.js')
            .then(registration => console.log('Service Worker registered with scope:', registration.scope))
            .catch(error => console.error('Service Worker registration failed:', error));
    }

    const data = {
        notes: [],
        assignments: [],
        tasks: [],
        meetings: []
    };

    function saveData() {
        localStorage.setItem('collegeOrganizerData', JSON.stringify(data));
    }

    function loadData() {
        const savedData = localStorage.getItem('collegeOrganizerData');
        if (savedData) {
            const parsedData = JSON.parse(savedData);
            Object.assign(data, parsedData);
        }
    }

    function render() {
        for (const category in data) {
            const container = document.getElementById(`${category}-container`);
            if (container) {
                container.innerHTML = '';
                data[category].forEach(item => {
                    const element = createItemElement(item, category);
                    container.appendChild(element);
                });
            }
        }
        feather.replace();
    }

    function createItemElement(item, category) {
        const element = document.createElement('div');
        element.className = 'card bg-base-100 shadow-xl note-appear';
        element.setAttribute('data-id', item.id);

        let content = '';
        let actions = `
            <button class="btn btn-ghost btn-sm btn-square" onclick="deleteItem('${category}', '${item.id}')" title="Delete">
                <i data-feather="trash-2"></i>
            </button>
        `;

        if (category === 'notes') {
            const reminderButtonIcon = item.reminder ? 'bell-off' : 'bell';
            const reminderTime = item.reminder ? new Date(item.reminder).toLocaleString() : '';
            content = `
                <h2 class="card-title" contenteditable="true" onblur="updateItem('${category}', '${item.id}', 'title', this.innerText)">${item.title}</h2>
                <p contenteditable="true" onblur="updateItem('${category}', '${item.id}', 'content', this.innerText)">${item.content}</p>
                <div id="reminder-display-${item.id}" class="text-xs text-gray-500 mt-2">${reminderTime}</div>
            `;
            actions = `
                <input type="datetime-local" class="input input-sm" id="reminder-time-${item.id}" style="display: none;">
                <button class="btn btn-ghost btn-sm btn-square" onclick="toggleReminder('${item.id}')" title="${item.reminder ? 'Clear Reminder' : 'Set Reminder'}">
                    <i data-feather="${reminderButtonIcon}"></i>
                </button>
                <button class="btn btn-ghost btn-sm btn-square" onclick="deleteItem('${category}', '${item.id}')" title="Delete">
                    <i data-feather="trash-2"></i>
                </button>
            `;
        } else if (category === 'assignments') {
            content = `
                <h2 class="card-title" contenteditable="true" onblur="updateItem('${category}', '${item.id}', 'title', this.innerText)">${item.title}</h2>
                <p contenteditable="true" onblur="updateItem('${category}', '${item.id}', 'details', this.innerText)">${item.details}</p>
                <div class="form-control">
                    <label class="label cursor-pointer">
                        <span class="label-text">Completed</span>
                        <input type="checkbox" ${item.completed ? 'checked' : ''} class="checkbox" onchange="updateItem('${category}', '${item.id}', 'completed', this.checked)" />
                    </label>
                </div>
            `;
        } else if (category === 'tasks') {
             content = `
                <h2 class="card-title" contenteditable="true" onblur="updateItem('${category}', '${item.id}', 'title', this.innerText)">${item.title}</h2>
                 <div class="form-control">
                    <label class="label cursor-pointer">
                        <span class="label-text">Completed</span>
                        <input type="checkbox" ${item.completed ? 'checked' : ''} class="checkbox" onchange="updateItem('${category}', '${item.id}', 'completed', this.checked)" />
                    </label>
                </div>
            `;
        } else if (category === 'meetings') {
            content = `
                <h2 class="card-title" contenteditable="true" onblur="updateItem('${category}', '${item.id}', 'title', this.innerText)">${item.title}</h2>
                <p contenteditable="true" onblur="updateItem('${category}', '${item.id}', 'agenda', this.innerText)">${item.agenda}</p>
                <input type="datetime-local" value="${item.time || ''}" class="input input-sm mt-2" onchange="updateItem('${category}', '${item.id}', 'time', this.value)">
            `;
        }

        element.innerHTML = `
            <div class="card-body">
                ${content}
                <div class="card-actions justify-end">
                    ${actions}
                </div>
            </div>
        `;
        return element;
    }
    
    window.toggleReminder = function(id) {
        const reminderInput = document.getElementById(`reminder-time-${id}`);
        const note = data.notes.find(note => note.id === id);

        if (note.reminder) {
            // Clear reminder
            delete note.reminder;
            saveData();
            render();
        } else {
            // Show reminder input
            if (reminderInput.style.display === 'none') {
                reminderInput.style.display = 'block';
                reminderInput.onchange = () => {
                    if (Notification.permission === 'granted') {
                        setReminder(id, reminderInput.value);
                        reminderInput.style.display = 'none';
                    } else if (Notification.permission !== 'denied') {
                        Notification.requestPermission().then(permission => {
                            if (permission === 'granted') {
                                setReminder(id, reminderInput.value);
                                reminderInput.style.display = 'none';
                            }
                        });
                    }
                };
            } else {
                reminderInput.style.display = 'none';
            }
        }
    }

    window.setReminder = function(id, reminderTime) {
        const note = data.notes.find(note => note.id === id);
        if (note) {
            note.reminder = reminderTime;
            saveData();
            scheduleNotification(note);
            render();
        }
    }

    function scheduleNotification(note) {
        const reminderTime = new Date(note.reminder).getTime();
        const now = new Date().getTime();
        const delay = reminderTime - now;

        if (delay > 0 && navigator.serviceWorker.controller) {
            navigator.serviceWorker.controller.postMessage({
                type: 'scheduleNotification',
                title: note.title,
                options: {
                    body: note.content,
                    icon: 'favicon.ico'
                },
                timeout: delay
            });
        }
    }

    window.updateItem = function(category, id, field, value) {
        const item = data[category].find(i => i.id === id);
        if (item) {
            item[field] = value;
            saveData();
        }
    }

    window.deleteItem = function(category, id) {
        if (confirm('Are you sure you want to delete this item?')) {
            const itemElement = document.querySelector(`#${category}-container [data-id='${id}']`);
            if (itemElement) {
                itemElement.classList.add('note-disappear');
                itemElement.addEventListener('animationend', () => {
                    data[category] = data[category].filter(i => i.id !== id);
                    saveData();
                    render();
                });
            } else {
                data[category] = data[category].filter(i => i.id !== id);
                saveData();
                render();
            }
        }
    }

    function showCategory(category) {
        document.querySelectorAll('.category-content').forEach(content => {
            content.style.display = 'none';
        });
        document.getElementById(`${category}-container`).style.display = 'grid';

        document.querySelectorAll('#category-tabs .tab').forEach(tab => {
            tab.classList.remove('tab-active');
        });
        document.querySelector(`#category-tabs [data-category='${category}']`).classList.add('tab-active');

        activeCategory = category;
    }

    categoryTabs.addEventListener('click', (e) => {
        if (e.target.matches('[data-category]')) {
            showCategory(e.target.dataset.category);
        }
    });

    newItemButton.addEventListener('click', () => {
        const id = Date.now().toString();
        let newItem;
        if (activeCategory === 'notes') {
            newItem = { id, title: 'New Note', content: 'Write something...' };
        } else if (activeCategory === 'assignments') {
            newItem = { id, title: 'New Assignment', details: 'Details about the assignment', completed: false };
        } else if (activeCategory === 'tasks') {
            newItem = { id, title: 'New Task', completed: false };
        } else if (activeCategory === 'meetings') {
            newItem = { id, title: 'New Meeting', agenda: 'Agenda...' };
        }

        if (newItem) {
            data[activeCategory].unshift(newItem);
            saveData();
            render();
            showCategory(activeCategory);

            const newItemElement = document.querySelector(`#${activeCategory}-container [data-id='${id}'] .card-title`);
            if (newItemElement) {
                newItemElement.focus();
                const selection = window.getSelection();
                const range = document.createRange();
                range.selectNodeContents(newItemElement);
                selection.removeAllRanges();
                selection.addRange(range);
            }
        }
    });

    loadData();
    render();
    showCategory(activeCategory);
});