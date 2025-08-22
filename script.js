// public/script.js - ФИНАЛЬНАЯ ВЕРСИЯ С АВАТАРОМ

// Убедитесь, что здесь ваш актуальный ПОСТОЯННЫЙ URL с хостинга
const BACKEND_URL = 'https://vk-photo-gallery.onrender.com';

document.addEventListener('DOMContentLoaded', () => {
    // --- Получаем все нужные элементы со страницы ---
    const gallery = document.getElementById('photo-gallery');
    const uploadForm = document.getElementById('upload-form');
    const searchInput = document.getElementById('search-input');
    const tagFilter = document.getElementById('tag-filter');
    const photoModal = document.getElementById('photo-modal');
    const modalImage = document.getElementById('modal-image');
    const modalTitle = document.getElementById('modal-title');
    const modalTags = document.getElementById('modal-tags');
    const modalCloseBtn = document.getElementById('modal-close-btn');
    
    // --- НОВЫЕ ЭЛЕМЕНТЫ: для профиля пользователя ---
    const userAvatar = document.getElementById('user-avatar');
    const userName = document.getElementById('user-name');

    // --- Функция для получения заголовка авторизации VK ---
    async function getVkAuthHeader() {
        // Получаем строку параметров запуска (?vk_user_id=123&...)
        const launchParams = window.location.search.slice(1);
        // Кодируем ее в Base64 и возвращаем как заголовок
        return { 'X-VK-Auth': btoa(launchParams) };
    }

    // --- Основная инициализация и привязка событий ---
    async function main() {
        const vkBridge = window.vkBridge || null;
        if (vkBridge) {
            vkBridge.send('VKWebAppInit');

            // --- ДОБАВЛЯЕМ ЛОГИКУ ПОЛУЧЕНИЯ ДАННЫХ ПОЛЬЗОВАТЕЛЯ ---
            try {
                const userData = await vkBridge.send('VKWebAppGetUserInfo');
                if (userData.photo_200) {
                    userAvatar.src = userData.photo_200;
                }
                userName.textContent = `${userData.first_name} ${userData.last_name}`;
            } catch (error) {
                console.error("Не удалось получить данные пользователя:", error);
                userName.textContent = 'Гость';
            }
            // --- КОНЕЦ БЛОКА ---
        }

        const authHeader = await getVkAuthHeader();
        
        // Привязываем события
        uploadForm.addEventListener('submit', (e) => handleUpload(e, authHeader));
        modalCloseBtn.addEventListener('click', closeModal);
        photoModal.addEventListener('click', (event) => { if (event.target === photoModal) closeModal(); });
        document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && photoModal.classList.contains('modal-open')) closeModal(); });

        let debounceTimeout;
        searchInput.addEventListener('input', () => {
            clearTimeout(debounceTimeout);
            debounceTimeout = setTimeout(() => {
                fetchAndDisplayPhotos(authHeader, searchInput.value.trim(), tagFilter.value);
            }, 300);
        });

        tagFilter.addEventListener('change', () => {
            fetchAndDisplayPhotos(authHeader, searchInput.value.trim(), tagFilter.value);
        });
        
        // Первичная загрузка данных
        fetchAndDisplayPhotos(authHeader);
        populateTagFilter(authHeader);
    }

    // --- Остальные функции (без изменений) ---
    async function populateTagFilter(authHeader) {
        try {
            const response = await fetch(`${BACKEND_URL}/tags`, { headers: authHeader });
            const tags = await response.json();
            const currentVal = tagFilter.value;
            tagFilter.innerHTML = '<option value="">Все теги</option>';
            tags.forEach(tag => { const option = document.createElement('option'); option.value = tag; option.textContent = tag; tagFilter.appendChild(option); });
            tagFilter.value = currentVal;
        } catch (error) { console.error("Не удалось загрузить теги:", error); }
    }

    async function fetchAndDisplayPhotos(authHeader, searchTerm = '', selectedTag = '') {
        const params = new URLSearchParams();
        if (searchTerm) params.append('search_query', searchTerm);
        if (selectedTag) params.append('tag_filter', selectedTag);
        const queryString = params.toString();
        let url = `${BACKEND_URL}/photos`;
        if (queryString) url += `?${queryString}`;
        try {
            const response = await fetch(url, { headers: authHeader });
            if (!response.ok) throw new Error('Ошибка сети');
            const photos = await response.json();
            gallery.innerHTML = '';
            if (photos.length === 0) {
                gallery.innerHTML = '<p>Фотографии не найдены.</p>';
            } else {
                photos.forEach(photo => {
                    const card = document.createElement('div');
                    card.className = 'photo-card';
                    const deleteBtn = document.createElement('button');
                    deleteBtn.className = 'delete-btn';
                    deleteBtn.innerHTML = '&times;';
                    deleteBtn.addEventListener('click', (e) => { e.stopPropagation(); deletePhoto(photo.id, card); });
                    card.appendChild(deleteBtn);
                    const img = document.createElement('img');
                    img.alt = photo.title;
                    img.addEventListener('click', () => openModal(photo));
                    fetch(`${BACKEND_URL}${photo.url}`, { headers: authHeader })
                        .then(res => res.blob()).then(blob => { img.src = URL.createObjectURL(blob); });
                    const title = document.createElement('p');
                    title.textContent = photo.title;
                    const tagsContainer = document.createElement('div');
                    tagsContainer.className = 'tags-container';
                    photo.tags.forEach(tag => { const tagSpan = document.createElement('span'); tagSpan.className = 'tag'; tagSpan.textContent = tag; tagsContainer.appendChild(tagSpan); });
                    card.appendChild(img); card.appendChild(title); card.appendChild(tagsContainer);
                    gallery.appendChild(card);
                });
            }
        } catch (error) { console.error('Ошибка при загрузке фото:', error); gallery.innerHTML = '<p>Не удалось загрузить фотографии.</p>'; }
    }
    
    async function deletePhoto(photoId, cardElement) {
        if (!confirm('Вы уверены, что хотите удалить это фото?')) return;
        try {
            const authHeader = await getVkAuthHeader();
            const response = await fetch(`${BACKEND_URL}/photo/${photoId}`, { method: 'DELETE', headers: authHeader });
            if (response.ok) { cardElement.remove(); populateTagFilter(authHeader); } else { alert('Не удалось удалить фото.'); }
        } catch (error) { console.error('Ошибка при удалении фото:', error); alert('Произошла сетевая ошибка.'); }
    }

    async function handleUpload(event, authHeader) {
        event.preventDefault();
        const titleInput = document.getElementById('photo-title');
        const fileInput = document.getElementById('photo-file');
        const tagsInput = document.getElementById('photo-tags');
        if (!fileInput.files[0]) { alert('Пожалуйста, выберите файл.'); return; }
        const formData = new FormData();
        formData.append('title', titleInput.value);
        formData.append('file', fileInput.files[0]);
        formData.append('tags', tagsInput.value);
        try {
            const response = await fetch(`${BACKEND_URL}/upload`, { method: 'POST', headers: authHeader, body: formData });
            if (!response.ok) throw new Error('Ошибка при загрузке файла');
            alert('Фото успешно загружено!');
            uploadForm.reset();
            const currentSearch = searchInput.value.trim(); const currentTag = tagFilter.value;
            fetchAndDisplayPhotos(authHeader, currentSearch, currentTag);
            populateTagFilter(authHeader);
        } catch (error) { console.error('Ошибка загрузки:', error); alert(`Произошла ошибка: ${error.message}`); }
    }

    function openModal(photo) {
        modalImage.src = '';
        getVkAuthHeader().then(authHeader => {
            fetch(`${BACKEND_URL}${photo.url}`, { headers: authHeader })
                .then(res => res.blob()).then(blob => { modalImage.src = URL.createObjectURL(blob); });
        });
        modalTitle.textContent = photo.title;
        modalTags.innerHTML = '';
        photo.tags.forEach(tag => { const tagSpan = document.createElement('span'); tagSpan.className = 'tag'; tagSpan.textContent = tag; modalTags.appendChild(tagSpan); });
        photoModal.classList.add('modal-open'); document.body.classList.add('no-scroll');
    }

    function closeModal() {
        photoModal.classList.remove('modal-open'); document.body.classList.remove('no-scroll');
    }

    main();
});