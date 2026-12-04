// i18n module: supports uk, ru, de, en
const translations = {
  ru: {
    locate: 'Моё местоположение',
    point: 'Спуск/выход',
    legend: 'Легенда',
    navigable: 'Судоходно',
    nonNavigable: 'Несудоходно',
    toggleNonNavigable: 'Показать несудоходные',
    addPoint: 'Добавить точку',
    addPointActive: 'Отмена (кликните карту)',
    promptPointName: 'Название точки',
    userAdded: 'Добавлено пользователем',
    delete: 'Удалить',
    cancel: 'Отмена',
    save: 'Сохранить',
    addPhoto: 'Фото (необязательно)',
    submitted: 'Точка отправлена на модерацию.',
    submitError: 'Ошибка при отправке. Попробуйте ещё раз.',
    fileTooLarge: 'Файл слишком большой. Максимальный размер — 3 МБ.',
    fileWrongType: 'Неподдерживаемый формат файла. Разрешены только JPEG, PNG и WebP.',
    fileProcessingError: 'Не удалось обработать изображение. Попробуйте другой файл.',
  },
  uk: {
    locate: 'Моє місцезнаходження',
    point: 'Спуск/вихід',
    legend: 'Легенда',
    navigable: 'Судноплавно',
    nonNavigable: 'Не судноплавно',
    toggleNonNavigable: 'Показати не судноплавні',
    addPoint: 'Додати точку',
    addPointActive: 'Скасувати (клікніть карту)',
    promptPointName: 'Назва точки',
    userAdded: 'Додано користувачем',
    delete: 'Видалити',
    cancel: 'Скасувати',
    save: 'Зберегти',
    addPhoto: 'Фото (необовʼязково)',
    submitted: 'Точку надіслано на модерацію.',
    submitError: 'Помилка при надсиланні. Спробуйте ще раз.',
    fileTooLarge: 'Файл занадто великий. Максимальний розмір — 3 МБ.',
    fileWrongType: 'Непідтримуваний формат файлу. Дозволені лише JPEG, PNG та WebP.',
    fileProcessingError: 'Не вдалося обробити зображення. Спробуйте інший файл.',
  },
  de: {
    locate: 'Mein Standort',
    point: 'Ein-/Ausstieg',
    legend: 'Legende',
    navigable: 'Befahrbar',
    nonNavigable: 'Nicht befahrbar',
    toggleNonNavigable: 'Nicht befahrbare anzeigen',
    addPoint: 'Punkt hinzufügen',
    addPointActive: 'Abbrechen (Karte klicken)',
    promptPointName: 'Name des Punktes',
    userAdded: 'Vom Nutzer hinzugefügt',
    delete: 'Löschen',
    cancel: 'Abbrechen',
    save: 'Speichern',
    addPhoto: 'Foto (optional)',
    submitted: 'Punkt zur Prüfung eingereicht.',
    submitError: 'Fehler beim Einreichen. Bitte erneut versuchen.',
    fileTooLarge: 'Die Datei ist zu groß. Maximal 3 MB erlaubt.',
    fileWrongType: 'Nicht unterstütztes Dateiformat. Nur JPEG, PNG und WebP sind erlaubt.',
    fileProcessingError: 'Bild konnte nicht verarbeitet werden. Bitte versuche eine andere Datei.',
  },
  en: {
    locate: 'My location',
    point: 'Launch/exit point',
    legend: 'Legend',
    navigable: 'Navigable',
    nonNavigable: 'Non-navigable',
    toggleNonNavigable: 'Show non-navigable',
    addPoint: 'Add point',
    addPointActive: 'Cancel (click the map)',
    promptPointName: 'Point name',
    userAdded: 'User added',
    delete: 'Delete',
    cancel: 'Cancel',
    save: 'Save',
    addPhoto: 'Photo (optional)',
    submitted: 'Point submitted for moderation.',
    submitError: 'Submission failed. Please try again.',
    fileTooLarge: 'File is too large. Maximum size is 3 MB.',
    fileWrongType: 'Unsupported file format. Only JPEG, PNG, and WebP are allowed.',
    fileProcessingError: 'Failed to process image. Please try another file.',
  },
};

let currentLang = 'ru';

export function t(key) {
  return translations[currentLang][key] || key;
}

export function initI18n(selectEl) {
  function apply(lang) {
    currentLang = lang;
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const k = el.dataset.i18n;
      el.textContent = t(k);
    });
    window.dispatchEvent(new CustomEvent('i18n:changed'));
  }
  apply(selectEl.value);
  selectEl.addEventListener('change', (e) => apply(e.target.value));
}
