import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import LanguageDetector from 'i18next-browser-languagedetector'

const en = {
  nav: { problems: 'Problems', segments: 'Segments', settings: 'Settings' },
  common: {
    save: 'Save',
    approve: 'Approve',
    reopen: 'Reopen',
    prev: 'Prev',
    next: 'Next',
    page: 'page {{page}} · total {{total}}',
    openInWme: 'Open in WME',
    all: 'all',
    segment: 'segment',
  },
  banner: {
    sessionDead: 'Waze session is {{status}} — scanning is paused.',
    goSettings: 'Paste a fresh cookie in Settings',
    badApiKey: 'API key is missing or invalid — requests are rejected.',
    goSettingsKey: 'Set the key in Settings',
  },
  status: { open: 'open', approved: 'approved', resolved: 'resolved' },
  checks: {
    'speed-in-settlement': {
      label: 'High speed limit in settlement',
      description:
        'Speed limit at or above the threshold inside a named settlement',
    },
    'unconnected-crossing': {
      label: 'Unconnected crossing segments',
      description:
        'Same-level segments that cross without a shared junction node',
    },
    'without-speed': {
      label: 'Missing speed limit',
      description: 'Drivable direction without a speed limit',
    },
    'low-lock': {
      label: 'Lock below minimum',
      description: 'Lock rank lower than required for the road type',
    },
    'short-segment': {
      label: 'Very short segment',
      description: 'Segment shorter than 5 meters',
    },
    'name-without-city': {
      label: 'Street name without a city',
      description: 'Street-style name on a street that has no city',
    },
    unpaved: {
      label: 'Unpaved segment',
      description: 'Segment marked as unpaved',
    },
    'reverse-only': {
      label: 'Reverse-only direction',
      description: 'One-way B→A segment; should be normalized to A→B',
    },
    toll: {
      label: 'Toll segment',
      description: 'Segment with a toll flag',
    },
    'new-segment': {
      label: 'Untouched auto-created segment',
      description: 'Segment never edited since automatic creation',
    },
    'street-id-fragmentation': {
      label: 'Same name, different street IDs',
      description: 'One street name split across multiple street IDs',
    },
    'route-alternate-with-city': {
      label: 'Route-number alternate with a city',
      description:
        'Alternate route-number street is bound to a city; it must be city-less',
    },
    'avg-zone-not-flagged': {
      label: 'Official average-speed zone not mapped',
      description:
        'Official average-speed control zone has no flagged Waze segments',
    },
    'avg-flag-without-zone': {
      label: 'Average-speed flag without official zone',
      description:
        'Waze segment flagged for average-speed control outside any official zone',
    },
    'official-camera-missing': {
      label: 'Official camera missing in Waze',
      description: 'Official stationary camera has no Waze camera nearby',
    },
    'waze-camera-unofficial': {
      label: 'Waze camera not in official registry',
      description: 'Waze camera has no official stationary camera nearby',
    },
  },
  problems: {
    title: 'Problems',
    check: 'Check',
    segments: 'Segments',
    location: 'Location',
    details: 'Details',
    statusCol: 'Status',
    detected: 'Detected',
    actions: 'Actions',
    allChecks: 'All checks',
    open: 'open',
    approved: 'approved',
    resolved: 'resolved',
    kmh: 'km/h',
    level: 'level',
  },
  segments: {
    title: 'Segments',
    id: 'ID',
    roadType: 'Road type',
    speed: 'Speed fwd/rev',
    length: 'Length',
    lock: 'Lock',
    level: 'Level',
    lastSeen: 'Last seen',
    allRoadTypes: 'All road types',
    zoomHint:
      'Zoom in to see segment geometry on the map (min zoom {{zoom}}).',
  },
  settings: {
    title: 'Settings',
    apiKey: 'API key',
    apiKeyDesc:
      'The admin key of this instance (X-Api-Key). Stored in your browser.',
    apiKeyPlaceholder: 'admin API key',
    session: 'Waze session',
    sessionDesc:
      'The scanner talks to Waze with your editor session (_web_session cookie). WME login is passwordless, so the cookie is the only way in: waze.com → DevTools → Application → Cookies → _web_session.',
    pasteCookie: 'Paste session cookie',
    cookieTitle: 'Waze session cookie',
    cookieDesc:
      'Paste the value of the _web_session cookie from www.waze.com. The server validates it via /login/get and keeps it alive.',
    cookiePlaceholder: '_web_session value',
    validating: 'Validating…',
    validated: 'validated {{date}}',
    rank: 'rank',
    scanner: 'Scanner',
    scannerDesc:
      'Tile queue over the country polygon; a full pass is spread over days.',
    reseed: 'Reseed tiles',
    seeding: 'Seeding…',
    runTick: 'Run tick now',
    scanning: 'Scanning…',
    lastTick: 'last tick',
    disabled: 'disabled',
  },
}

const ru: typeof en = {
  nav: { problems: 'Проблемы', segments: 'Сегменты', settings: 'Настройки' },
  common: {
    save: 'Сохранить',
    approve: 'Принять',
    reopen: 'Переоткрыть',
    prev: 'Назад',
    next: 'Вперёд',
    page: 'страница {{page}} · всего {{total}}',
    openInWme: 'Открыть в WME',
    all: 'все',
    segment: 'сегмент',
  },
  banner: {
    sessionDead: 'Сессия Waze: {{status}} — сканирование приостановлено.',
    goSettings: 'Вставьте свежий cookie в Настройках',
    badApiKey: 'API-ключ отсутствует или неверен — запросы отклоняются.',
    goSettingsKey: 'Задайте ключ в Настройках',
  },
  status: { open: 'открыта', approved: 'принята', resolved: 'решена' },
  checks: {
    'speed-in-settlement': {
      label: 'Завышенная скорость в населённом пункте',
      description:
        'Ограничение скорости не ниже порога внутри именованного населённого пункта',
    },
    'unconnected-crossing': {
      label: 'Несоединённые пересекающиеся сегменты',
      description:
        'Сегменты одного уровня пересекаются без общего узла-перекрёстка',
    },
    'without-speed': {
      label: 'Нет ограничения скорости',
      description: 'Проезжее направление без ограничения скорости',
    },
    'low-lock': {
      label: 'Блокировка ниже минимума',
      description: 'Lock ниже требуемого для типа дороги',
    },
    'short-segment': {
      label: 'Очень короткий сегмент',
      description: 'Сегмент короче 5 метров',
    },
    'name-without-city': {
      label: 'Название улицы без города',
      description: 'Уличное название у улицы без населённого пункта',
    },
    unpaved: {
      label: 'Грунтовая дорога',
      description: 'Сегмент с флагом «без покрытия»',
    },
    'reverse-only': {
      label: 'Направление только B→A',
      description: 'Односторонний сегмент B→A; принято нормализовать в A→B',
    },
    toll: {
      label: 'Платный сегмент',
      description: 'Сегмент с флагом платности',
    },
    'new-segment': {
      label: 'Нетронутый автосозданный сегмент',
      description: 'Сегмент ни разу не редактировался после автосоздания',
    },
    'street-id-fragmentation': {
      label: 'Одно название — разные ID улицы',
      description: 'Одно название улицы разбито на несколько ID',
    },
    'route-alternate-with-city': {
      label: 'Номер трассы в альтернативе с городом',
      description:
        'Альтернативное имя-номер трассы привязано к городу, а должно быть без города',
    },
    'avg-zone-not-flagged': {
      label: 'Официальная зона средней скорости не отмечена',
      description:
        'У официальной зоны контроля средней скорости нет отмеченных сегментов в Waze',
    },
    'avg-flag-without-zone': {
      label: 'Флаг средней скорости вне официальной зоны',
      description:
        'Сегмент отмечен контролем средней скорости вне официальной зоны',
    },
    'official-camera-missing': {
      label: 'Официальная камера отсутствует в Waze',
      description: 'У официальной камеры нет камеры Waze поблизости',
    },
    'waze-camera-unofficial': {
      label: 'Камера Waze вне официального реестра',
      description: 'У камеры Waze нет официальной камеры поблизости',
    },
  },
  problems: {
    title: 'Проблемы',
    check: 'Проверка',
    segments: 'Сегменты',
    location: 'Где',
    details: 'Детали',
    statusCol: 'Статус',
    detected: 'Обнаружена',
    actions: 'Действия',
    allChecks: 'Все проверки',
    open: 'открытые',
    approved: 'принятые',
    resolved: 'решённые',
    kmh: 'км/ч',
    level: 'уровень',
  },
  segments: {
    title: 'Сегменты',
    id: 'ID',
    roadType: 'Тип дороги',
    speed: 'Скорость туда/обратно',
    length: 'Длина',
    lock: 'Блокировка',
    level: 'Уровень',
    lastSeen: 'Обновлён',
    allRoadTypes: 'Все типы дорог',
    zoomHint:
      'Приблизьте карту, чтобы увидеть геометрию сегментов (мин. зум {{zoom}}).',
  },
  settings: {
    title: 'Настройки',
    apiKey: 'API-ключ',
    apiKeyDesc:
      'Админ-ключ этого инстанса (X-Api-Key). Хранится в вашем браузере.',
    apiKeyPlaceholder: 'админ API-ключ',
    session: 'Сессия Waze',
    sessionDesc:
      'Сканер обращается к Waze с вашей сессией редактора (cookie _web_session). Вход в WME теперь без пароля, поэтому cookie — единственный способ: waze.com → DevTools → Application → Cookies → _web_session.',
    pasteCookie: 'Вставить cookie сессии',
    cookieTitle: 'Cookie сессии Waze',
    cookieDesc:
      'Вставьте значение cookie _web_session с www.waze.com. Сервер проверит его через /login/get и будет поддерживать сессию.',
    cookiePlaceholder: 'значение _web_session',
    validating: 'Проверяю…',
    validated: 'проверена {{date}}',
    rank: 'ранг',
    scanner: 'Сканер',
    scannerDesc:
      'Очередь тайлов по контуру страны; полный проход распределён на дни.',
    reseed: 'Пересеять тайлы',
    seeding: 'Сею…',
    runTick: 'Запустить тик',
    scanning: 'Сканирую…',
    lastTick: 'последний тик',
    disabled: 'отключено',
  },
}

const uk: typeof en = {
  nav: { problems: 'Проблеми', segments: 'Сегменти', settings: 'Налаштування' },
  common: {
    save: 'Зберегти',
    approve: 'Прийняти',
    reopen: 'Перевідкрити',
    prev: 'Назад',
    next: 'Вперед',
    page: 'сторінка {{page}} · всього {{total}}',
    openInWme: 'Відкрити у WME',
    all: 'всі',
    segment: 'сегмент',
  },
  banner: {
    sessionDead: 'Сесія Waze: {{status}} — сканування призупинено.',
    goSettings: 'Вставте свіжий cookie в Налаштуваннях',
    badApiKey: 'API-ключ відсутній або невірний — запити відхиляються.',
    goSettingsKey: 'Задайте ключ у Налаштуваннях',
  },
  status: { open: 'відкрита', approved: 'прийнята', resolved: 'вирішена' },
  checks: {
    'speed-in-settlement': {
      label: 'Завищена швидкість у населеному пункті',
      description:
        'Обмеження швидкості не нижче порогу всередині іменованого населеного пункту',
    },
    'unconnected-crossing': {
      label: "Нез'єднані сегменти, що перетинаються",
      description:
        "Сегменти одного рівня перетинаються без спільного вузла-перехрестя",
    },
    'without-speed': {
      label: 'Немає обмеження швидкості',
      description: 'Проїзний напрямок без обмеження швидкості',
    },
    'low-lock': {
      label: 'Блокування нижче мінімуму',
      description: 'Lock нижче потрібного для типу дороги',
    },
    'short-segment': {
      label: 'Дуже короткий сегмент',
      description: 'Сегмент коротший за 5 метрів',
    },
    'name-without-city': {
      label: 'Назва вулиці без міста',
      description: 'Вулична назва у вулиці без населеного пункту',
    },
    unpaved: {
      label: 'Ґрунтова дорога',
      description: 'Сегмент із прапорцем «без покриття»',
    },
    'reverse-only': {
      label: 'Напрямок лише B→A',
      description: 'Односторонній сегмент B→A; прийнято нормалізувати в A→B',
    },
    toll: {
      label: 'Платний сегмент',
      description: 'Сегмент із прапорцем платності',
    },
    'new-segment': {
      label: 'Неторканий автостворений сегмент',
      description: 'Сегмент жодного разу не редагувався після автостворення',
    },
    'street-id-fragmentation': {
      label: 'Одна назва — різні ID вулиці',
      description: 'Одна назва вулиці розбита на кілька ID',
    },
    'route-alternate-with-city': {
      label: 'Номер траси в альтернативі з містом',
      description:
        "Альтернативне ім'я-номер траси прив'язане до міста, а має бути без міста",
    },
    'avg-zone-not-flagged': {
      label: 'Офіційна зона середньої швидкості не позначена',
      description:
        'В офіційної зони контролю середньої швидкості немає позначених сегментів у Waze',
    },
    'avg-flag-without-zone': {
      label: 'Прапорець середньої швидкості поза офіційною зоною',
      description:
        'Сегмент позначено контролем середньої швидкості поза офіційною зоною',
    },
    'official-camera-missing': {
      label: 'Офіційна камера відсутня у Waze',
      description: 'В офіційної камери немає камери Waze поблизу',
    },
    'waze-camera-unofficial': {
      label: 'Камера Waze поза офіційним реєстром',
      description: 'У камери Waze немає офіційної камери поблизу',
    },
  },
  problems: {
    title: 'Проблеми',
    check: 'Перевірка',
    segments: 'Сегменти',
    location: 'Де',
    details: 'Деталі',
    statusCol: 'Статус',
    detected: 'Виявлена',
    actions: 'Дії',
    allChecks: 'Всі перевірки',
    open: 'відкриті',
    approved: 'прийняті',
    resolved: 'вирішені',
    kmh: 'км/год',
    level: 'рівень',
  },
  segments: {
    title: 'Сегменти',
    id: 'ID',
    roadType: 'Тип дороги',
    speed: 'Швидкість туди/назад',
    length: 'Довжина',
    lock: 'Блокування',
    level: 'Рівень',
    lastSeen: 'Оновлений',
    allRoadTypes: 'Всі типи доріг',
    zoomHint:
      'Наблизьте мапу, щоб побачити геометрію сегментів (мін. зум {{zoom}}).',
  },
  settings: {
    title: 'Налаштування',
    apiKey: 'API-ключ',
    apiKeyDesc:
      'Адмін-ключ цього інстансу (X-Api-Key). Зберігається у вашому браузері.',
    apiKeyPlaceholder: 'адмін API-ключ',
    session: 'Сесія Waze',
    sessionDesc:
      'Сканер звертається до Waze з вашою сесією редактора (cookie _web_session). Вхід у WME тепер без пароля, тому cookie — єдиний спосіб: waze.com → DevTools → Application → Cookies → _web_session.',
    pasteCookie: 'Вставити cookie сесії',
    cookieTitle: 'Cookie сесії Waze',
    cookieDesc:
      'Вставте значення cookie _web_session з www.waze.com. Сервер перевірить його через /login/get і підтримуватиме сесію.',
    cookiePlaceholder: 'значення _web_session',
    validating: 'Перевіряю…',
    validated: 'перевірена {{date}}',
    rank: 'ранг',
    scanner: 'Сканер',
    scannerDesc:
      'Черга тайлів за контуром країни; повний прохід розподілено на дні.',
    reseed: 'Пересіяти тайли',
    seeding: 'Сію…',
    runTick: 'Запустити тік',
    scanning: 'Сканую…',
    lastTick: 'останній тік',
    disabled: 'вимкнено',
  },
}

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      ru: { translation: ru },
      uk: { translation: uk },
    },
    fallbackLng: 'en',
    supportedLngs: ['en', 'ru', 'uk'],
    interpolation: { escapeValue: false },
    detection: {
      order: ['localStorage', 'navigator'],
      caches: ['localStorage'],
    },
  })

export default i18n
