// UI translations. English is the default. Every language must define every key (checked by tsc).
// To add a language: add it to LANGS, copy the EN block, translate the values.

export type Lang = 'en' | 'fa' | 'es' | 'ru' | 'zh' | 'ar' | 'fr' | 'de' | 'pt' | 'tr'

export const LANGS: Array<{ id: Lang; name: string; rtl?: boolean }> = [
  { id: 'en', name: 'English' },
  { id: 'fa', name: 'فارسی', rtl: true },
  { id: 'es', name: 'Español' },
  { id: 'ru', name: 'Русский' },
  { id: 'zh', name: '中文（简体）' },
  { id: 'ar', name: 'العربية', rtl: true },
  { id: 'fr', name: 'Français' },
  { id: 'de', name: 'Deutsch' },
  { id: 'pt', name: 'Português' },
  { id: 'tr', name: 'Türkçe' }
]

const EN = {
  win_title: 'LittleCat Settings', title: 'LittleCat Settings', subtitle: 'All changes apply to the cat instantly.', version: 'Version {v}',
  sec_coat: 'Coat', coat_black: 'Black', coat_siamese: 'Siamese', coat_orange: 'Orange Tabby', coat_white: 'White', coat_grey: 'Grey', coat_calico: 'Calico',
  sec_custom: 'Custom coat', f_fur: 'Fur', f_belly: 'Belly', f_eye: 'Eyes', f_keyboard: 'Keyboard', f_mouse: 'Mouse', f_earInner: 'Inner ears', f_tailTip: 'Tail tip', f_points: 'Ears / paws / tail', f_keyAccent: 'Accent keys',
  ph_name: 'Coat name (e.g. Ghost)', save: 'Save', saved_coats: 'Saved coats (click × to delete):', delete: 'Delete',
  sec_size: 'Size & look', size_mini: 'Mini', size_small: 'Small', size_medium: 'Medium', size_large: 'Large', scale: 'Custom scale', opacity: 'Window opacity', green: 'Green-screen mode', green_hint: 'Solid #00FF00 background for streaming',
  sec_fat: 'Chubbiness', fat_normal: 'Slim & normal', fat_little: 'A bit chubby', fat_fat: 'Chubby', fat_very: 'Very chubby', fat_body: 'Body (face gets a little chubbier too)', fat_face: 'Face & cheeks (extra)', fat_hint: 'Change the overall size with "Custom scale" above.',
  sec_kbmouse: 'Keyboard & mouse', kb_model: 'Keyboard', kb_compact: 'Compact white', kb_gaming: 'Gaming (RGB)', kb_retro: 'Retro (IBM)', kb_round: 'Round keys (typewriter)', mouse_model: 'Mouse', mouse_modern: 'Modern', mouse_gaming: 'Gaming (RGB)', mouse_retro: 'Retro (wired)',
  kbmouse_hint: 'Each model has its own colours. A custom coat\'s keyboard and mouse colours override them.',
  sec_behavior: 'Behaviour', beh_mode: 'Mode', beh_monitor: 'Monitoring', beh_cat: 'Real cat',
  beh_hint: 'Monitoring: the cat types and clicks along with you. Real cat: it follows the cursor with its eyes, plays with it when it comes close, gets bored (yarn ball, licking, scratching the screen) and falls asleep lying down. A sleeping cat only wakes up after 3 quick clicks on it.',
  beh_sleep_mouse: 'Sleep when the mouse hasn\'t moved for', beh_sleep_play: 'Sleep when I haven\'t played with the cat for', beh_sleep_hint: '0 = never sleeps on its own. The cat wakes up again after 3 quick clicks on it.', beh_catsound: 'Keyboard sound in real-cat mode', unit_min: '{n} min', val_off: 'Off',
  follow: 'Cat moves its mouse when the real mouse moves (Monitoring mode)', locked: 'Lock mode (clicks pass through the cat)', locked_hint: 'Only the small lock button stays clickable',
  position: 'Window position', position_hint: 'Drag the cat\'s body to move it; the position is remembered', reset_pos: 'Reset to corner',
  sec_sound: 'Sound', snd_on: 'Keyboard click sound', snd_type: 'Sound', snd_builtin: 'Built-in sounds', snd_imported: 'Imported packs', snd_preview: 'Preview',
  snd_import: 'Import a Mechvibes sound pack', snd_import_hint: 'Download a pack (zip) from mechvibes.com/sound-packs and add it here. Both Mechvibes formats are supported.', snd_zip: 'zip…', snd_dir: 'folder…',
  snd_delete_row: 'Remove the selected pack from the app', snd_random: 'Random sound for each key press', snd_random_hint: 'Imported packs: pick one random key sound per press (special keys keep their own sound).',
  import_failed: 'Import failed: {e}', volume: 'Volume', purr: 'Purring when petted',
  sp_cream: 'Creamy thock', sp_blue: 'Blue switch (clicky)', sp_brown: 'Brown switch (tactile)', sp_red: 'Red switch (smooth)', sp_typewriter: 'Typewriter', sp_pop: 'Bubble pop',
  sp_topre: 'Topre thud', sp_laptop: 'Laptop scissor', sp_buckling: 'Buckling spring (IBM)', sp_wood: 'Wooden tick', sp_marble: 'Marble / crystal', sp_chip: '8-bit blip',
  sec_privacy: 'Floating letters & privacy', letters: 'Show floating letters above the keyboard', privacy: 'Privacy mode',
  privacy_note: '🔒 Keystrokes are never saved to disk, logged or sent over the network; the app makes no network requests at all, and only the current key code is held in memory for the animation. In Privacy mode no letters are shown and the cat taps random keys, so it is safe to type passwords.',
  sec_system: 'System', language: 'Language', autolaunch: 'Start with Windows', autolaunch_hint: 'The cat appears where you last left it', quit_row: 'Quit the app completely', quit: 'Quit',
  github: 'Project on GitHub', github_hint: 'Source code, releases and issues',
  tray_show: 'Show cat', tray_hide: 'Hide cat', tray_settings: 'Settings…', tray_lock: 'Lock mode (click-through)', tray_privacy: 'Privacy mode (no letters)', tray_quit: 'Quit',
  lock_on: 'Unlock', lock_off: 'Lock (clicks pass through)', dlg_folder: 'Sound pack folder (contains config.json)', dlg_zip: 'Sound pack zip file'
}
export type Key = keyof typeof EN
type Dict = Record<Key, string>

const FA: Dict = {
  win_title: 'تنظیمات LittleCat', title: 'تنظیمات LittleCat', subtitle: 'همه تغییرات همان لحظه روی گربه اعمال می‌شود.', version: 'نسخه {v}',
  sec_coat: 'رنگ گربه', coat_black: 'مشکی', coat_siamese: 'سیامی', coat_orange: 'نارنجی', coat_white: 'سفید', coat_grey: 'طوسی', coat_calico: 'سه‌رنگ',
  sec_custom: 'ساخت رنگ دلخواه', f_fur: 'رنگ خز', f_belly: 'رنگ سینه', f_eye: 'رنگ چشم', f_keyboard: 'رنگ کیبورد', f_mouse: 'رنگ موس', f_earInner: 'داخل گوش', f_tailTip: 'نوک دم', f_points: 'گوش/پنجه/دم', f_keyAccent: 'کلیدهای نارنجی',
  ph_name: 'نام رنگ (مثلاً شبح)', save: 'ذخیره', saved_coats: 'رنگ‌های ذخیره‌شده (برای حذف روی × بزنید):', delete: 'حذف',
  sec_size: 'اندازه و ظاهر', size_mini: 'مینی', size_small: 'کوچک', size_medium: 'متوسط', size_large: 'بزرگ', scale: 'مقیاس دلخواه', opacity: 'شفافیت پنجره', green: 'حالت گرین‌اسکرین', green_hint: 'پس‌زمینه سبز یکدست (#00FF00) برای استریم',
  sec_fat: 'چاقی گربه', fat_normal: 'لاغر و نرمال', fat_little: 'کمی چاق', fat_fat: 'چاق', fat_very: 'خیلی چاق', fat_body: 'چاقی بدن (صورت هم کمی چاق می‌شود)', fat_face: 'گونه و صورت (اضافه)', fat_hint: 'اندازه کلی گربه را از «مقیاس دلخواه» بالا تغییر بده.',
  sec_kbmouse: 'کیبورد و موس', kb_model: 'مدل کیبورد', kb_compact: 'کامپکت سفید', kb_gaming: 'گیمینگ (RGB)', kb_retro: 'قدیمی (IBM)', kb_round: 'دکمه گرد (ماشین تحریر)', mouse_model: 'مدل موس', mouse_modern: 'مدرن', mouse_gaming: 'گیمینگ (RGB)', mouse_retro: 'قدیمی (سیمی)',
  kbmouse_hint: 'هر مدل رنگ‌های خودش را دارد. رنگ کیبورد و موسِ «رنگ دلخواه» جای رنگ مدل را می‌گیرد.',
  sec_behavior: 'رفتار گربه', beh_mode: 'حالت', beh_monitor: 'مانیتورینگ', beh_cat: 'گربه واقعی',
  beh_hint: 'مانیتورینگ: گربه همراه شما تایپ و کلیک می‌کند. گربه واقعی: با چشم‌هایش نشانگر را دنبال می‌کند، وقتی نشانگر نزدیک می‌شود با آن بازی می‌کند، وقتی حوصله‌اش سر برود (توپ نخی، لیس زدن، چنگ انداختن روی صفحه) سرگرم می‌شود و دراز کشیده می‌خوابد. گربه‌ی خواب فقط با ۳ کلیک سریع روی آن بیدار می‌شود.',
  beh_sleep_mouse: 'خوابیدن وقتی موس بی‌حرکت بوده به مدت', beh_sleep_play: 'خوابیدن وقتی با گربه بازی نکرده‌ام به مدت', beh_sleep_hint: 'صفر = هیچ‌وقت خودش نمی‌خوابد. گربه با ۳ کلیک سریع دوباره بیدار می‌شود.', beh_catsound: 'صدای کیبورد در حالت گربه واقعی', unit_min: '{n} دقیقه', val_off: 'خاموش',
  follow: 'وقتی موس واقعی تکان می‌خورد، گربه موسش را تکان بدهد (حالت مانیتورینگ)', locked: 'حالت قفل (کلیک از روی گربه رد شود)', locked_hint: 'فقط دکمه کوچک قفل کلیک‌پذیر می‌ماند',
  position: 'موقعیت پنجره', position_hint: 'با کشیدن بدن گربه جابه‌جا می‌شود و برای اجرای بعدی یادش می‌ماند', reset_pos: 'بازگشت به گوشه صفحه',
  sec_sound: 'صدا', snd_on: 'صدای کلیک کیبورد', snd_type: 'نوع صدا', snd_builtin: 'صداهای آماده', snd_imported: 'پک‌های ایمپورت‌شده', snd_preview: 'پیش‌نمایش',
  snd_import: 'ایمپورت پک صدای Mechvibes', snd_import_hint: 'پک را از mechvibes.com/sound-packs دانلود کن (zip) و اینجا اضافه کن. هر دو فرمت Mechvibes پشتیبانی می‌شود.', snd_zip: 'zip…', snd_dir: 'پوشه…',
  snd_delete_row: 'حذف پک انتخاب‌شده از برنامه', snd_random: 'صدای تصادفی برای هر کلیک', snd_random_hint: 'پک‌های ایمپورت‌شده: برای هر بار فشردن یک صدای تصادفی پخش می‌شود (کلیدهای ویژه صدای خودشان را دارند).',
  import_failed: 'ایمپورت نشد: {e}', volume: 'بلندی صدا', purr: 'صدای خرخر هنگام نوازش سر',
  sp_cream: 'کرمی (Thock عمیق)', sp_blue: 'سوئیچ آبی (Clicky)', sp_brown: 'سوئیچ قهوه‌ای (Tactile)', sp_red: 'سوئیچ قرمز (نرم)', sp_typewriter: 'ماشین تحریر', sp_pop: 'حباب',
  sp_topre: 'Topre (ضربه‌ی نرم)', sp_laptop: 'لپ‌تاپ (Scissor)', sp_buckling: 'فنری (IBM)', sp_wood: 'تیک چوبی', sp_marble: 'مرمر / کریستال', sp_chip: 'بیپ ۸ بیتی',
  sec_privacy: 'حروف شناور و حریم خصوصی', letters: 'نمایش حروف شناور بالای کیبورد', privacy: 'حالت حریم خصوصی',
  privacy_note: '🔒 فشردن کلیدها هرگز روی دیسک ذخیره، لاگ یا از اینترنت ارسال نمی‌شود؛ برنامه اصلاً درخواست شبکه نمی‌دهد و فقط کد کلید فعلی برای انیمیشن در حافظه می‌ماند. در حالت حریم خصوصی هیچ حرفی نمایش داده نمی‌شود و گربه روی کلیدهای تصادفی دست می‌زند، پس هنگام تایپ رمز عبور امن است.',
  sec_system: 'سیستم', language: 'زبان', autolaunch: 'اجرای خودکار با روشن شدن ویندوز', autolaunch_hint: 'گربه همان جایی که آخرین بار بود ظاهر می‌شود', quit_row: 'بستن کامل برنامه', quit: 'خروج',
  github: 'پروژه در گیت‌هاب', github_hint: 'کد منبع، نسخه‌ها و گزارش مشکل',
  tray_show: 'نمایش گربه', tray_hide: 'پنهان کردن گربه', tray_settings: 'تنظیمات…', tray_lock: 'حالت قفل (کلیک از روی گربه رد شود)', tray_privacy: 'حالت حریم خصوصی (بدون نمایش حروف)', tray_quit: 'خروج',
  lock_on: 'باز کردن قفل', lock_off: 'قفل (کلیک از روی گربه رد شود)', dlg_folder: 'پوشه پک صدا (شامل config.json)', dlg_zip: 'فایل zip پک صدا'
}

const ES: Dict = {
  win_title: 'Ajustes de LittleCat', title: 'Ajustes de LittleCat', subtitle: 'Todos los cambios se aplican al gato al instante.', version: 'Versión {v}',
  sec_coat: 'Pelaje', coat_black: 'Negro', coat_siamese: 'Siamés', coat_orange: 'Naranja atigrado', coat_white: 'Blanco', coat_grey: 'Gris', coat_calico: 'Calicó',
  sec_custom: 'Pelaje personalizado', f_fur: 'Pelo', f_belly: 'Barriga', f_eye: 'Ojos', f_keyboard: 'Teclado', f_mouse: 'Ratón', f_earInner: 'Interior de orejas', f_tailTip: 'Punta de la cola', f_points: 'Orejas / patas / cola', f_keyAccent: 'Teclas de acento',
  ph_name: 'Nombre (p. ej. Fantasma)', save: 'Guardar', saved_coats: 'Pelajes guardados (pulsa × para borrar):', delete: 'Borrar',
  sec_size: 'Tamaño y aspecto', size_mini: 'Mini', size_small: 'Pequeño', size_medium: 'Mediano', size_large: 'Grande', scale: 'Escala personalizada', opacity: 'Opacidad de la ventana', green: 'Modo pantalla verde', green_hint: 'Fondo #00FF00 sólido para streaming',
  sec_fat: 'Gordura', fat_normal: 'Delgado y normal', fat_little: 'Algo gordito', fat_fat: 'Gordito', fat_very: 'Muy gordito', fat_body: 'Cuerpo (la cara también engorda un poco)', fat_face: 'Cara y mejillas (extra)', fat_hint: 'Cambia el tamaño general con «Escala personalizada».',
  sec_kbmouse: 'Teclado y ratón', kb_model: 'Teclado', kb_compact: 'Compacto blanco', kb_gaming: 'Gaming (RGB)', kb_retro: 'Retro (IBM)', kb_round: 'Teclas redondas (máquina de escribir)', mouse_model: 'Ratón', mouse_modern: 'Moderno', mouse_gaming: 'Gaming (RGB)', mouse_retro: 'Retro (con cable)',
  kbmouse_hint: 'Cada modelo tiene sus colores. Los colores de teclado y ratón de un pelaje personalizado los sustituyen.',
  sec_behavior: 'Comportamiento', beh_mode: 'Modo', beh_monitor: 'Monitorización', beh_cat: 'Gato real',
  beh_hint: 'Monitorización: el gato teclea y hace clic contigo. Gato real: sigue el cursor con la mirada, juega con él cuando se acerca, se aburre (ovillo, lamerse, arañar la pantalla) y se duerme tumbado. Un gato dormido solo despierta con 3 clics rápidos sobre él.',
  beh_sleep_mouse: 'Dormir si el ratón no se mueve durante', beh_sleep_play: 'Dormir si no juego con el gato durante', beh_sleep_hint: '0 = nunca se duerme solo. Despierta con 3 clics rápidos sobre él.', beh_catsound: 'Sonido del teclado en modo gato real', unit_min: '{n} min', val_off: 'Desactivado',
  follow: 'El gato mueve su ratón cuando se mueve el real (modo Monitorización)', locked: 'Modo bloqueado (los clics atraviesan al gato)', locked_hint: 'Solo el botón de candado sigue activo',
  position: 'Posición de la ventana', position_hint: 'Arrastra el cuerpo del gato para moverlo; se recuerda la posición', reset_pos: 'Volver a la esquina',
  sec_sound: 'Sonido', snd_on: 'Sonido de clic del teclado', snd_type: 'Sonido', snd_builtin: 'Sonidos incluidos', snd_imported: 'Paquetes importados', snd_preview: 'Probar',
  snd_import: 'Importar paquete de sonido Mechvibes', snd_import_hint: 'Descarga un paquete (zip) de mechvibes.com/sound-packs y añádelo aquí. Se admiten ambos formatos de Mechvibes.', snd_zip: 'zip…', snd_dir: 'carpeta…',
  snd_delete_row: 'Quitar el paquete seleccionado de la app', snd_random: 'Sonido aleatorio en cada pulsación', snd_random_hint: 'Paquetes importados: un sonido de tecla aleatorio por pulsación (las teclas especiales mantienen el suyo).',
  import_failed: 'Error al importar: {e}', volume: 'Volumen', purr: 'Ronroneo al acariciar',
  sp_cream: 'Thock cremoso', sp_blue: 'Switch azul (clicky)', sp_brown: 'Switch marrón (táctil)', sp_red: 'Switch rojo (suave)', sp_typewriter: 'Máquina de escribir', sp_pop: 'Burbuja',
  sp_topre: 'Golpe Topre', sp_laptop: 'Portátil (tijera)', sp_buckling: 'Muelle (IBM)', sp_wood: 'Tic de madera', sp_marble: 'Mármol / cristal', sp_chip: 'Bip de 8 bits',
  sec_privacy: 'Letras flotantes y privacidad', letters: 'Mostrar letras flotantes sobre el teclado', privacy: 'Modo privacidad',
  privacy_note: '🔒 Las pulsaciones nunca se guardan en disco, se registran ni se envían por red; la app no hace ninguna petición de red y solo guarda en memoria el código de la tecla actual para la animación. En modo privacidad no se muestran letras y el gato pulsa teclas al azar, así que es seguro escribir contraseñas.',
  sec_system: 'Sistema', language: 'Idioma', autolaunch: 'Iniciar con Windows', autolaunch_hint: 'El gato aparece donde lo dejaste', quit_row: 'Cerrar la app por completo', quit: 'Salir',
  github: 'Proyecto en GitHub', github_hint: 'Código fuente, versiones e incidencias',
  tray_show: 'Mostrar gato', tray_hide: 'Ocultar gato', tray_settings: 'Ajustes…', tray_lock: 'Modo bloqueado (clics atraviesan)', tray_privacy: 'Modo privacidad (sin letras)', tray_quit: 'Salir',
  lock_on: 'Desbloquear', lock_off: 'Bloquear (los clics atraviesan)', dlg_folder: 'Carpeta del paquete de sonido (con config.json)', dlg_zip: 'Archivo zip del paquete de sonido'
}

const RU: Dict = {
  win_title: 'Настройки LittleCat', title: 'Настройки LittleCat', subtitle: 'Все изменения сразу применяются к коту.', version: 'Версия {v}',
  sec_coat: 'Окрас', coat_black: 'Чёрный', coat_siamese: 'Сиамский', coat_orange: 'Рыжий табби', coat_white: 'Белый', coat_grey: 'Серый', coat_calico: 'Калико',
  sec_custom: 'Свой окрас', f_fur: 'Шерсть', f_belly: 'Живот', f_eye: 'Глаза', f_keyboard: 'Клавиатура', f_mouse: 'Мышь', f_earInner: 'Внутри ушей', f_tailTip: 'Кончик хвоста', f_points: 'Уши / лапы / хвост', f_keyAccent: 'Акцентные клавиши',
  ph_name: 'Название (например, Призрак)', save: 'Сохранить', saved_coats: 'Сохранённые окрасы (× — удалить):', delete: 'Удалить',
  sec_size: 'Размер и вид', size_mini: 'Мини', size_small: 'Малый', size_medium: 'Средний', size_large: 'Большой', scale: 'Свой масштаб', opacity: 'Прозрачность окна', green: 'Режим зелёного экрана', green_hint: 'Сплошной фон #00FF00 для стриминга',
  sec_fat: 'Упитанность', fat_normal: 'Стройный', fat_little: 'Слегка пухлый', fat_fat: 'Пухлый', fat_very: 'Очень пухлый', fat_body: 'Тело (мордочка тоже немного полнеет)', fat_face: 'Мордочка и щёки (дополнительно)', fat_hint: 'Общий размер меняется ползунком «Свой масштаб» выше.',
  sec_kbmouse: 'Клавиатура и мышь', kb_model: 'Клавиатура', kb_compact: 'Компактная белая', kb_gaming: 'Игровая (RGB)', kb_retro: 'Ретро (IBM)', kb_round: 'Круглые клавиши (печатная машинка)', mouse_model: 'Мышь', mouse_modern: 'Современная', mouse_gaming: 'Игровая (RGB)', mouse_retro: 'Ретро (проводная)',
  kbmouse_hint: 'У каждой модели свои цвета. Цвета клавиатуры и мыши из своего окраса заменяют их.',
  sec_behavior: 'Поведение', beh_mode: 'Режим', beh_monitor: 'Мониторинг', beh_cat: 'Настоящий кот',
  beh_hint: 'Мониторинг: кот печатает и кликает вместе с вами. Настоящий кот: следит глазами за курсором, играет с ним, когда он рядом, скучает (клубок, умывание, царапает экран) и засыпает, вытянувшись. Спящего кота разбудят только 3 быстрых клика по нему.',
  beh_sleep_mouse: 'Засыпать, если мышь не двигалась', beh_sleep_play: 'Засыпать, если я не играю с котом', beh_sleep_hint: '0 = сам не засыпает. Просыпается после 3 быстрых кликов по нему.', beh_catsound: 'Звук клавиатуры в режиме «Настоящий кот»', unit_min: '{n} мин', val_off: 'Выкл.',
  follow: 'Кот двигает свою мышь, когда двигается настоящая (режим «Мониторинг»)', locked: 'Режим блокировки (клики проходят сквозь кота)', locked_hint: 'Остаётся доступной только маленькая кнопка замка',
  position: 'Положение окна', position_hint: 'Перетащите тело кота; положение запоминается', reset_pos: 'Вернуть в угол',
  sec_sound: 'Звук', snd_on: 'Звук нажатия клавиш', snd_type: 'Звук', snd_builtin: 'Встроенные звуки', snd_imported: 'Импортированные паки', snd_preview: 'Прослушать',
  snd_import: 'Импорт звукового пака Mechvibes', snd_import_hint: 'Скачайте пак (zip) на mechvibes.com/sound-packs и добавьте сюда. Поддерживаются оба формата Mechvibes.', snd_zip: 'zip…', snd_dir: 'папка…',
  snd_delete_row: 'Удалить выбранный пак из приложения', snd_random: 'Случайный звук на каждое нажатие', snd_random_hint: 'Импортированные паки: на каждое нажатие случайный звук клавиши (специальные клавиши сохраняют свой).',
  import_failed: 'Не удалось импортировать: {e}', volume: 'Громкость', purr: 'Мурлыканье при поглаживании',
  sp_cream: 'Кремовый «thock»', sp_blue: 'Синий свитч (щелчок)', sp_brown: 'Коричневый свитч (тактильный)', sp_red: 'Красный свитч (плавный)', sp_typewriter: 'Печатная машинка', sp_pop: 'Пузырёк',
  sp_topre: 'Topre (глухой)', sp_laptop: 'Ноутбук (ножничный)', sp_buckling: 'Buckling spring (IBM)', sp_wood: 'Деревянный стук', sp_marble: 'Мрамор / хрусталь', sp_chip: '8-битный писк',
  sec_privacy: 'Плавающие буквы и приватность', letters: 'Показывать плавающие буквы над клавиатурой', privacy: 'Режим приватности',
  privacy_note: '🔒 Нажатия клавиш никогда не сохраняются на диск, не логируются и не отправляются по сети; приложение вообще не делает сетевых запросов, а в памяти для анимации хранится только код текущей клавиши. В режиме приватности буквы не показываются, а кот нажимает случайные клавиши — можно безопасно вводить пароли.',
  sec_system: 'Система', language: 'Язык', autolaunch: 'Запускать вместе с Windows', autolaunch_hint: 'Кот появится там, где вы его оставили', quit_row: 'Полностью закрыть приложение', quit: 'Выход',
  github: 'Проект на GitHub', github_hint: 'Исходный код, релизы и обсуждения',
  tray_show: 'Показать кота', tray_hide: 'Скрыть кота', tray_settings: 'Настройки…', tray_lock: 'Режим блокировки (сквозные клики)', tray_privacy: 'Режим приватности (без букв)', tray_quit: 'Выход',
  lock_on: 'Разблокировать', lock_off: 'Заблокировать (клики проходят сквозь)', dlg_folder: 'Папка звукового пака (с config.json)', dlg_zip: 'Zip-файл звукового пака'
}

const ZH: Dict = {
  win_title: 'LittleCat 设置', title: 'LittleCat 设置', subtitle: '所有更改会立即应用到小猫身上。', version: '版本 {v}',
  sec_coat: '毛色', coat_black: '黑猫', coat_siamese: '暹罗猫', coat_orange: '橘猫', coat_white: '白猫', coat_grey: '灰猫', coat_calico: '三花猫',
  sec_custom: '自定义毛色', f_fur: '毛发', f_belly: '肚皮', f_eye: '眼睛', f_keyboard: '键盘', f_mouse: '鼠标', f_earInner: '耳朵内侧', f_tailTip: '尾巴尖', f_points: '耳朵/爪子/尾巴', f_keyAccent: '强调键',
  ph_name: '毛色名称（如：幽灵）', save: '保存', saved_coats: '已保存的毛色（点 × 删除）：', delete: '删除',
  sec_size: '大小与外观', size_mini: '迷你', size_small: '小', size_medium: '中', size_large: '大', scale: '自定义缩放', opacity: '窗口不透明度', green: '绿幕模式', green_hint: '纯色 #00FF00 背景，适合直播',
  sec_fat: '胖瘦', fat_normal: '苗条正常', fat_little: '微胖', fat_fat: '胖', fat_very: '非常胖', fat_body: '身体（脸也会稍微变圆）', fat_face: '脸和脸颊（额外）', fat_hint: '整体大小请用上方的“自定义缩放”调整。',
  sec_kbmouse: '键盘和鼠标', kb_model: '键盘', kb_compact: '紧凑白色', kb_gaming: '游戏风（RGB）', kb_retro: '复古（IBM）', kb_round: '圆键帽（打字机）', mouse_model: '鼠标', mouse_modern: '现代', mouse_gaming: '游戏风（RGB）', mouse_retro: '复古（有线）',
  kbmouse_hint: '每种样式有自己的配色。自定义毛色中的键盘和鼠标颜色会覆盖它们。',
  sec_behavior: '行为', beh_mode: '模式', beh_monitor: '陪伴办公', beh_cat: '真实小猫',
  beh_hint: '陪伴办公：小猫和你一起打字、点击。真实小猫：用眼睛跟随光标，光标靠近时会和它玩耍，无聊时会玩毛线球、舔毛、抓屏幕，并趴着睡觉。熟睡的小猫只有在快速点击它 3 次后才会醒来。',
  beh_sleep_mouse: '鼠标不动超过多久后入睡', beh_sleep_play: '不和小猫玩耍超过多久后入睡', beh_sleep_hint: '0 = 从不自动入睡。快速点击它 3 次即可唤醒。', beh_catsound: '真实小猫模式下的键盘声', unit_min: '{n} 分钟', val_off: '关闭',
  follow: '真实鼠标移动时，小猫也移动它的鼠标（陪伴办公模式）', locked: '锁定模式（点击穿透小猫）', locked_hint: '只有小锁按钮仍可点击',
  position: '窗口位置', position_hint: '拖动小猫的身体即可移动，位置会被记住', reset_pos: '回到屏幕角落',
  sec_sound: '声音', snd_on: '键盘点击声', snd_type: '音效', snd_builtin: '内置音效', snd_imported: '已导入的音效包', snd_preview: '试听',
  snd_import: '导入 Mechvibes 音效包', snd_import_hint: '从 mechvibes.com/sound-packs 下载音效包（zip）并添加到这里。支持两种 Mechvibes 格式。', snd_zip: 'zip…', snd_dir: '文件夹…',
  snd_delete_row: '从应用中移除所选音效包', snd_random: '每次按键随机音效', snd_random_hint: '已导入的音效包：每次按键随机播放一个按键音（特殊键保持自己的音效）。',
  import_failed: '导入失败：{e}', volume: '音量', purr: '抚摸时发出呼噜声',
  sp_cream: '奶油 thock 声', sp_blue: '青轴（清脆）', sp_brown: '茶轴（段落感）', sp_red: '红轴（顺滑）', sp_typewriter: '打字机', sp_pop: '气泡声',
  sp_topre: 'Topre 闷响', sp_laptop: '笔记本剪刀脚', sp_buckling: '屈曲弹簧（IBM）', sp_wood: '木质滴答', sp_marble: '大理石/水晶', sp_chip: '8 位嘀声',
  sec_privacy: '浮动字母与隐私', letters: '在键盘上方显示浮动字母', privacy: '隐私模式',
  privacy_note: '🔒 按键内容绝不会保存到磁盘、写入日志或通过网络发送；应用完全不发起任何网络请求，内存中只为动画保留当前按键代码。隐私模式下不显示任何字母，小猫会随机敲键，因此输入密码也很安全。',
  sec_system: '系统', language: '语言', autolaunch: '随 Windows 启动', autolaunch_hint: '小猫会出现在你上次放置的位置', quit_row: '完全退出应用', quit: '退出',
  github: 'GitHub 项目主页', github_hint: '源代码、发行版与问题反馈',
  tray_show: '显示小猫', tray_hide: '隐藏小猫', tray_settings: '设置…', tray_lock: '锁定模式（点击穿透）', tray_privacy: '隐私模式（不显示字母）', tray_quit: '退出',
  lock_on: '解锁', lock_off: '锁定（点击穿透）', dlg_folder: '音效包文件夹（包含 config.json）', dlg_zip: '音效包 zip 文件'
}

const AR: Dict = {
  win_title: 'إعدادات LittleCat', title: 'إعدادات LittleCat', subtitle: 'تُطبَّق جميع التغييرات على القطة فورًا.', version: 'الإصدار {v}',
  sec_coat: 'لون الفراء', coat_black: 'أسود', coat_siamese: 'سيامي', coat_orange: 'برتقالي مخطط', coat_white: 'أبيض', coat_grey: 'رمادي', coat_calico: 'ثلاثي الألوان',
  sec_custom: 'لون فراء مخصص', f_fur: 'الفراء', f_belly: 'البطن', f_eye: 'العينان', f_keyboard: 'لوحة المفاتيح', f_mouse: 'الفأرة', f_earInner: 'داخل الأذنين', f_tailTip: 'طرف الذيل', f_points: 'الأذنان / الكفوف / الذيل', f_keyAccent: 'مفاتيح التمييز',
  ph_name: 'اسم اللون (مثلًا: الشبح)', save: 'حفظ', saved_coats: 'الألوان المحفوظة (اضغط × للحذف):', delete: 'حذف',
  sec_size: 'الحجم والمظهر', size_mini: 'صغير جدًا', size_small: 'صغير', size_medium: 'متوسط', size_large: 'كبير', scale: 'مقياس مخصص', opacity: 'شفافية النافذة', green: 'وضع الشاشة الخضراء', green_hint: 'خلفية #00FF00 صلبة للبث',
  sec_fat: 'الامتلاء', fat_normal: 'نحيف وطبيعي', fat_little: 'ممتلئ قليلًا', fat_fat: 'ممتلئ', fat_very: 'ممتلئ جدًا', fat_body: 'الجسم (يمتلئ الوجه قليلًا أيضًا)', fat_face: 'الوجه والخدان (إضافي)', fat_hint: 'غيّر الحجم العام من «مقياس مخصص» أعلاه.',
  sec_kbmouse: 'لوحة المفاتيح والفأرة', kb_model: 'لوحة المفاتيح', kb_compact: 'بيضاء مدمجة', kb_gaming: 'ألعاب (RGB)', kb_retro: 'كلاسيكية (IBM)', kb_round: 'مفاتيح دائرية (آلة كاتبة)', mouse_model: 'الفأرة', mouse_modern: 'حديثة', mouse_gaming: 'ألعاب (RGB)', mouse_retro: 'كلاسيكية (بسلك)',
  kbmouse_hint: 'لكل طراز ألوانه. تحلّ ألوان لوحة المفاتيح والفأرة في اللون المخصص محلها.',
  sec_behavior: 'السلوك', beh_mode: 'الوضع', beh_monitor: 'المراقبة', beh_cat: 'قطة حقيقية',
  beh_hint: 'المراقبة: تكتب القطة وتنقر معك. قطة حقيقية: تتبع المؤشر بعينيها، وتلعب به عندما يقترب، وتشعر بالملل (كرة خيط، لعق نفسها، خدش الشاشة) ثم تنام مستلقية. القطة النائمة لا تستيقظ إلا بعد 3 نقرات سريعة عليها.',
  beh_sleep_mouse: 'النوم عندما لا تتحرك الفأرة لمدة', beh_sleep_play: 'النوم عندما لا ألعب مع القطة لمدة', beh_sleep_hint: '0 = لا تنام من تلقاء نفسها. تستيقظ بعد 3 نقرات سريعة عليها.', beh_catsound: 'صوت لوحة المفاتيح في وضع القطة الحقيقية', unit_min: '{n} دقيقة', val_off: 'معطّل',
  follow: 'تحرّك القطة فأرتها عند تحريك الفأرة الحقيقية (وضع المراقبة)', locked: 'وضع القفل (تمر النقرات عبر القطة)', locked_hint: 'يبقى زر القفل الصغير فقط قابلًا للنقر',
  position: 'موضع النافذة', position_hint: 'اسحب جسم القطة لتحريكها؛ يُحفظ الموضع', reset_pos: 'العودة إلى الزاوية',
  sec_sound: 'الصوت', snd_on: 'صوت نقر لوحة المفاتيح', snd_type: 'الصوت', snd_builtin: 'أصوات مدمجة', snd_imported: 'حزم مستوردة', snd_preview: 'استماع',
  snd_import: 'استيراد حزمة أصوات Mechvibes', snd_import_hint: 'نزّل حزمة (zip) من mechvibes.com/sound-packs وأضفها هنا. يدعم التطبيق صيغتي Mechvibes.', snd_zip: 'zip…', snd_dir: 'مجلد…',
  snd_delete_row: 'إزالة الحزمة المحددة من التطبيق', snd_random: 'صوت عشوائي لكل ضغطة', snd_random_hint: 'الحزم المستوردة: صوت مفتاح عشوائي لكل ضغطة (تحتفظ المفاتيح الخاصة بصوتها).',
  import_failed: 'فشل الاستيراد: {e}', volume: 'مستوى الصوت', purr: 'خرخرة عند المداعبة',
  sp_cream: 'ثوك كريمي', sp_blue: 'مفتاح أزرق (نقري)', sp_brown: 'مفتاح بني (ملموس)', sp_red: 'مفتاح أحمر (سلس)', sp_typewriter: 'آلة كاتبة', sp_pop: 'فقاعة',
  sp_topre: 'ضربة Topre', sp_laptop: 'حاسوب محمول (مقصّي)', sp_buckling: 'نابض (IBM)', sp_wood: 'نقرة خشبية', sp_marble: 'رخام / كريستال', sp_chip: 'صفير 8 بت',
  sec_privacy: 'الحروف العائمة والخصوصية', letters: 'إظهار حروف عائمة فوق لوحة المفاتيح', privacy: 'وضع الخصوصية',
  privacy_note: '🔒 لا تُحفظ ضغطات المفاتيح على القرص ولا تُسجَّل ولا تُرسل عبر الشبكة؛ لا يُجري التطبيق أي طلب شبكة، ويُحتفظ في الذاكرة فقط برمز المفتاح الحالي للحركة. في وضع الخصوصية لا تظهر أي حروف وتضغط القطة مفاتيح عشوائية، فيمكنك كتابة كلمات المرور بأمان.',
  sec_system: 'النظام', language: 'اللغة', autolaunch: 'التشغيل مع Windows', autolaunch_hint: 'تظهر القطة حيث تركتها آخر مرة', quit_row: 'إغلاق التطبيق بالكامل', quit: 'خروج',
  github: 'المشروع على GitHub', github_hint: 'الشيفرة المصدرية والإصدارات والمشكلات',
  tray_show: 'إظهار القطة', tray_hide: 'إخفاء القطة', tray_settings: 'الإعدادات…', tray_lock: 'وضع القفل (تمرير النقرات)', tray_privacy: 'وضع الخصوصية (بلا حروف)', tray_quit: 'خروج',
  lock_on: 'إلغاء القفل', lock_off: 'قفل (تمر النقرات)', dlg_folder: 'مجلد حزمة الأصوات (يحتوي config.json)', dlg_zip: 'ملف zip لحزمة الأصوات'
}

const FR: Dict = {
  win_title: 'Réglages de LittleCat', title: 'Réglages de LittleCat', subtitle: 'Tous les changements s’appliquent au chat instantanément.', version: 'Version {v}',
  sec_coat: 'Pelage', coat_black: 'Noir', coat_siamese: 'Siamois', coat_orange: 'Roux tigré', coat_white: 'Blanc', coat_grey: 'Gris', coat_calico: 'Calico',
  sec_custom: 'Pelage personnalisé', f_fur: 'Poil', f_belly: 'Ventre', f_eye: 'Yeux', f_keyboard: 'Clavier', f_mouse: 'Souris', f_earInner: 'Intérieur des oreilles', f_tailTip: 'Bout de la queue', f_points: 'Oreilles / pattes / queue', f_keyAccent: 'Touches d’accent',
  ph_name: 'Nom (ex. Fantôme)', save: 'Enregistrer', saved_coats: 'Pelages enregistrés (clic sur × pour supprimer) :', delete: 'Supprimer',
  sec_size: 'Taille et aspect', size_mini: 'Mini', size_small: 'Petit', size_medium: 'Moyen', size_large: 'Grand', scale: 'Échelle personnalisée', opacity: 'Opacité de la fenêtre', green: 'Mode fond vert', green_hint: 'Fond #00FF00 uni pour le streaming',
  sec_fat: 'Rondeur', fat_normal: 'Mince et normal', fat_little: 'Un peu rond', fat_fat: 'Rond', fat_very: 'Très rond', fat_body: 'Corps (le visage s’arrondit un peu aussi)', fat_face: 'Visage et joues (en plus)', fat_hint: 'Modifiez la taille globale avec « Échelle personnalisée » ci-dessus.',
  sec_kbmouse: 'Clavier et souris', kb_model: 'Clavier', kb_compact: 'Compact blanc', kb_gaming: 'Gaming (RVB)', kb_retro: 'Rétro (IBM)', kb_round: 'Touches rondes (machine à écrire)', mouse_model: 'Souris', mouse_modern: 'Moderne', mouse_gaming: 'Gaming (RVB)', mouse_retro: 'Rétro (filaire)',
  kbmouse_hint: 'Chaque modèle a ses couleurs. Les couleurs clavier/souris d’un pelage personnalisé les remplacent.',
  sec_behavior: 'Comportement', beh_mode: 'Mode', beh_monitor: 'Surveillance', beh_cat: 'Vrai chat',
  beh_hint: 'Surveillance : le chat tape et clique avec vous. Vrai chat : il suit le curseur des yeux, joue avec lui quand il s’approche, s’ennuie (pelote de laine, toilette, griffer l’écran) et s’endort allongé. Un chat endormi ne se réveille qu’après 3 clics rapides sur lui.',
  beh_sleep_mouse: 'S’endormir si la souris ne bouge pas pendant', beh_sleep_play: 'S’endormir si je ne joue pas avec le chat pendant', beh_sleep_hint: '0 = ne s’endort jamais seul. Il se réveille après 3 clics rapides.', beh_catsound: 'Son du clavier en mode vrai chat', unit_min: '{n} min', val_off: 'Désactivé',
  follow: 'Le chat bouge sa souris quand la vraie souris bouge (mode Surveillance)', locked: 'Mode verrouillé (les clics traversent le chat)', locked_hint: 'Seul le petit bouton cadenas reste cliquable',
  position: 'Position de la fenêtre', position_hint: 'Faites glisser le corps du chat ; la position est mémorisée', reset_pos: 'Revenir dans le coin',
  sec_sound: 'Son', snd_on: 'Son de frappe du clavier', snd_type: 'Son', snd_builtin: 'Sons intégrés', snd_imported: 'Packs importés', snd_preview: 'Écouter',
  snd_import: 'Importer un pack de sons Mechvibes', snd_import_hint: 'Téléchargez un pack (zip) sur mechvibes.com/sound-packs et ajoutez-le ici. Les deux formats Mechvibes sont pris en charge.', snd_zip: 'zip…', snd_dir: 'dossier…',
  snd_delete_row: 'Retirer le pack sélectionné de l’application', snd_random: 'Son aléatoire à chaque frappe', snd_random_hint: 'Packs importés : un son de touche aléatoire par frappe (les touches spéciales gardent le leur).',
  import_failed: 'Échec de l’import : {e}', volume: 'Volume', purr: 'Ronronnement aux caresses',
  sp_cream: 'Thock crémeux', sp_blue: 'Switch bleu (clic)', sp_brown: 'Switch marron (tactile)', sp_red: 'Switch rouge (fluide)', sp_typewriter: 'Machine à écrire', sp_pop: 'Bulle',
  sp_topre: 'Choc Topre', sp_laptop: 'Portable (ciseaux)', sp_buckling: 'Ressort (IBM)', sp_wood: 'Tic en bois', sp_marble: 'Marbre / cristal', sp_chip: 'Bip 8 bits',
  sec_privacy: 'Lettres flottantes et confidentialité', letters: 'Afficher des lettres flottantes au-dessus du clavier', privacy: 'Mode confidentialité',
  privacy_note: '🔒 Les frappes ne sont jamais enregistrées sur le disque, journalisées ni envoyées sur le réseau ; l’application ne fait aucune requête réseau et ne garde en mémoire que le code de la touche actuelle pour l’animation. En mode confidentialité, aucune lettre n’est affichée et le chat tape sur des touches aléatoires : vous pouvez saisir vos mots de passe en toute sécurité.',
  sec_system: 'Système', language: 'Langue', autolaunch: 'Lancer avec Windows', autolaunch_hint: 'Le chat apparaît là où vous l’avez laissé', quit_row: 'Quitter complètement l’application', quit: 'Quitter',
  github: 'Projet sur GitHub', github_hint: 'Code source, versions et tickets',
  tray_show: 'Afficher le chat', tray_hide: 'Masquer le chat', tray_settings: 'Réglages…', tray_lock: 'Mode verrouillé (clics traversants)', tray_privacy: 'Mode confidentialité (sans lettres)', tray_quit: 'Quitter',
  lock_on: 'Déverrouiller', lock_off: 'Verrouiller (clics traversants)', dlg_folder: 'Dossier du pack de sons (avec config.json)', dlg_zip: 'Fichier zip du pack de sons'
}

const DE: Dict = {
  win_title: 'LittleCat-Einstellungen', title: 'LittleCat-Einstellungen', subtitle: 'Alle Änderungen gelten sofort für die Katze.', version: 'Version {v}',
  sec_coat: 'Fell', coat_black: 'Schwarz', coat_siamese: 'Siam', coat_orange: 'Rot getigert', coat_white: 'Weiß', coat_grey: 'Grau', coat_calico: 'Glückskatze',
  sec_custom: 'Eigenes Fell', f_fur: 'Fell', f_belly: 'Bauch', f_eye: 'Augen', f_keyboard: 'Tastatur', f_mouse: 'Maus', f_earInner: 'Ohr innen', f_tailTip: 'Schwanzspitze', f_points: 'Ohren / Pfoten / Schwanz', f_keyAccent: 'Akzenttasten',
  ph_name: 'Name (z. B. Geist)', save: 'Speichern', saved_coats: 'Gespeicherte Felle (× zum Löschen):', delete: 'Löschen',
  sec_size: 'Größe & Aussehen', size_mini: 'Mini', size_small: 'Klein', size_medium: 'Mittel', size_large: 'Groß', scale: 'Eigene Skalierung', opacity: 'Fenster-Deckkraft', green: 'Greenscreen-Modus', green_hint: 'Einfarbiger #00FF00-Hintergrund fürs Streaming',
  sec_fat: 'Molligkeit', fat_normal: 'Schlank & normal', fat_little: 'Etwas mollig', fat_fat: 'Mollig', fat_very: 'Sehr mollig', fat_body: 'Körper (das Gesicht wird auch etwas runder)', fat_face: 'Gesicht & Wangen (zusätzlich)', fat_hint: 'Die Gesamtgröße änderst du oben mit „Eigene Skalierung“.',
  sec_kbmouse: 'Tastatur & Maus', kb_model: 'Tastatur', kb_compact: 'Kompakt weiß', kb_gaming: 'Gaming (RGB)', kb_retro: 'Retro (IBM)', kb_round: 'Runde Tasten (Schreibmaschine)', mouse_model: 'Maus', mouse_modern: 'Modern', mouse_gaming: 'Gaming (RGB)', mouse_retro: 'Retro (Kabel)',
  kbmouse_hint: 'Jedes Modell hat eigene Farben. Tastatur- und Mausfarben eines eigenen Fells ersetzen sie.',
  sec_behavior: 'Verhalten', beh_mode: 'Modus', beh_monitor: 'Überwachung', beh_cat: 'Echte Katze',
  beh_hint: 'Überwachung: Die Katze tippt und klickt mit dir. Echte Katze: Sie folgt dem Cursor mit den Augen, spielt mit ihm, wenn er nah kommt, langweilt sich (Wollknäuel, Putzen, Bildschirm kratzen) und schläft ausgestreckt ein. Eine schlafende Katze wacht nur nach 3 schnellen Klicks auf.',
  beh_sleep_mouse: 'Einschlafen, wenn sich die Maus nicht bewegt für', beh_sleep_play: 'Einschlafen, wenn ich nicht mit der Katze spiele für', beh_sleep_hint: '0 = schläft nie von allein. Wacht nach 3 schnellen Klicks wieder auf.', beh_catsound: 'Tastaturton im Modus „Echte Katze“', unit_min: '{n} Min.', val_off: 'Aus',
  follow: 'Die Katze bewegt ihre Maus, wenn sich die echte bewegt (Überwachungsmodus)', locked: 'Sperrmodus (Klicks gehen durch die Katze)', locked_hint: 'Nur der kleine Schloss-Button bleibt klickbar',
  position: 'Fensterposition', position_hint: 'Ziehe den Körper der Katze zum Verschieben; die Position wird gemerkt', reset_pos: 'Zurück in die Ecke',
  sec_sound: 'Ton', snd_on: 'Tastenklick-Ton', snd_type: 'Klang', snd_builtin: 'Eingebaute Klänge', snd_imported: 'Importierte Packs', snd_preview: 'Anhören',
  snd_import: 'Mechvibes-Soundpack importieren', snd_import_hint: 'Lade ein Pack (zip) von mechvibes.com/sound-packs herunter und füge es hier hinzu. Beide Mechvibes-Formate werden unterstützt.', snd_zip: 'zip…', snd_dir: 'Ordner…',
  snd_delete_row: 'Ausgewähltes Pack aus der App entfernen', snd_random: 'Zufälliger Klang bei jedem Tastendruck', snd_random_hint: 'Importierte Packs: pro Tastendruck ein zufälliger Tastenklang (Sondertasten behalten ihren eigenen).',
  import_failed: 'Import fehlgeschlagen: {e}', volume: 'Lautstärke', purr: 'Schnurren beim Streicheln',
  sp_cream: 'Cremiges Thock', sp_blue: 'Blauer Switch (klickig)', sp_brown: 'Brauner Switch (taktil)', sp_red: 'Roter Switch (weich)', sp_typewriter: 'Schreibmaschine', sp_pop: 'Blubberblase',
  sp_topre: 'Topre-Dumpf', sp_laptop: 'Laptop (Scherenmechanik)', sp_buckling: 'Buckling Spring (IBM)', sp_wood: 'Holz-Ticken', sp_marble: 'Marmor / Kristall', sp_chip: '8-Bit-Piepen',
  sec_privacy: 'Schwebende Buchstaben & Datenschutz', letters: 'Schwebende Buchstaben über der Tastatur anzeigen', privacy: 'Datenschutzmodus',
  privacy_note: '🔒 Tastenanschläge werden nie auf der Festplatte gespeichert, protokolliert oder über das Netzwerk gesendet; die App stellt gar keine Netzwerkanfragen und hält nur den aktuellen Tastencode für die Animation im Speicher. Im Datenschutzmodus werden keine Buchstaben angezeigt und die Katze tippt auf zufällige Tasten – so kannst du sicher Passwörter eingeben.',
  sec_system: 'System', language: 'Sprache', autolaunch: 'Mit Windows starten', autolaunch_hint: 'Die Katze erscheint dort, wo du sie zuletzt abgelegt hast', quit_row: 'App vollständig beenden', quit: 'Beenden',
  github: 'Projekt auf GitHub', github_hint: 'Quellcode, Releases und Issues',
  tray_show: 'Katze anzeigen', tray_hide: 'Katze ausblenden', tray_settings: 'Einstellungen…', tray_lock: 'Sperrmodus (Klicks gehen durch)', tray_privacy: 'Datenschutzmodus (ohne Buchstaben)', tray_quit: 'Beenden',
  lock_on: 'Entsperren', lock_off: 'Sperren (Klicks gehen durch)', dlg_folder: 'Soundpack-Ordner (mit config.json)', dlg_zip: 'Soundpack-Zip-Datei'
}

const PT: Dict = {
  win_title: 'Configurações do LittleCat', title: 'Configurações do LittleCat', subtitle: 'Todas as alterações são aplicadas ao gato na hora.', version: 'Versão {v}',
  sec_coat: 'Pelagem', coat_black: 'Preto', coat_siamese: 'Siamês', coat_orange: 'Laranja rajado', coat_white: 'Branco', coat_grey: 'Cinza', coat_calico: 'Tricolor',
  sec_custom: 'Pelagem personalizada', f_fur: 'Pelo', f_belly: 'Barriga', f_eye: 'Olhos', f_keyboard: 'Teclado', f_mouse: 'Mouse', f_earInner: 'Interior das orelhas', f_tailTip: 'Ponta da cauda', f_points: 'Orelhas / patas / cauda', f_keyAccent: 'Teclas de destaque',
  ph_name: 'Nome (ex.: Fantasma)', save: 'Salvar', saved_coats: 'Pelagens salvas (clique em × para excluir):', delete: 'Excluir',
  sec_size: 'Tamanho e aparência', size_mini: 'Mini', size_small: 'Pequeno', size_medium: 'Médio', size_large: 'Grande', scale: 'Escala personalizada', opacity: 'Opacidade da janela', green: 'Modo tela verde', green_hint: 'Fundo #00FF00 sólido para streaming',
  sec_fat: 'Gordurinha', fat_normal: 'Magro e normal', fat_little: 'Um pouco gordinho', fat_fat: 'Gordinho', fat_very: 'Muito gordinho', fat_body: 'Corpo (o rosto também engorda um pouco)', fat_face: 'Rosto e bochechas (extra)', fat_hint: 'Mude o tamanho geral em «Escala personalizada» acima.',
  sec_kbmouse: 'Teclado e mouse', kb_model: 'Teclado', kb_compact: 'Compacto branco', kb_gaming: 'Gamer (RGB)', kb_retro: 'Retrô (IBM)', kb_round: 'Teclas redondas (máquina de escrever)', mouse_model: 'Mouse', mouse_modern: 'Moderno', mouse_gaming: 'Gamer (RGB)', mouse_retro: 'Retrô (com fio)',
  kbmouse_hint: 'Cada modelo tem suas cores. As cores de teclado e mouse de uma pelagem personalizada as substituem.',
  sec_behavior: 'Comportamento', beh_mode: 'Modo', beh_monitor: 'Monitoramento', beh_cat: 'Gato de verdade',
  beh_hint: 'Monitoramento: o gato digita e clica com você. Gato de verdade: segue o cursor com os olhos, brinca com ele quando chega perto, fica entediado (novelo, se lamber, arranhar a tela) e dorme deitado. Um gato dormindo só acorda com 3 cliques rápidos nele.',
  beh_sleep_mouse: 'Dormir se o mouse não se mover por', beh_sleep_play: 'Dormir se eu não brincar com o gato por', beh_sleep_hint: '0 = nunca dorme sozinho. Acorda com 3 cliques rápidos nele.', beh_catsound: 'Som do teclado no modo gato de verdade', unit_min: '{n} min', val_off: 'Desativado',
  follow: 'O gato mexe o mouse dele quando o mouse real se move (modo Monitoramento)', locked: 'Modo bloqueado (cliques atravessam o gato)', locked_hint: 'Só o pequeno botão de cadeado continua clicável',
  position: 'Posição da janela', position_hint: 'Arraste o corpo do gato para movê-lo; a posição é lembrada', reset_pos: 'Voltar ao canto',
  sec_sound: 'Som', snd_on: 'Som de clique do teclado', snd_type: 'Som', snd_builtin: 'Sons incluídos', snd_imported: 'Pacotes importados', snd_preview: 'Ouvir',
  snd_import: 'Importar pacote de sons Mechvibes', snd_import_hint: 'Baixe um pacote (zip) em mechvibes.com/sound-packs e adicione aqui. Os dois formatos do Mechvibes são aceitos.', snd_zip: 'zip…', snd_dir: 'pasta…',
  snd_delete_row: 'Remover o pacote selecionado do app', snd_random: 'Som aleatório a cada tecla', snd_random_hint: 'Pacotes importados: um som de tecla aleatório por toque (teclas especiais mantêm o próprio som).',
  import_failed: 'Falha ao importar: {e}', volume: 'Volume', purr: 'Ronronar ao fazer carinho',
  sp_cream: 'Thock cremoso', sp_blue: 'Switch azul (clicky)', sp_brown: 'Switch marrom (tátil)', sp_red: 'Switch vermelho (suave)', sp_typewriter: 'Máquina de escrever', sp_pop: 'Bolha',
  sp_topre: 'Baque Topre', sp_laptop: 'Notebook (tesoura)', sp_buckling: 'Mola (IBM)', sp_wood: 'Tique de madeira', sp_marble: 'Mármore / cristal', sp_chip: 'Bip de 8 bits',
  sec_privacy: 'Letras flutuantes e privacidade', letters: 'Mostrar letras flutuantes acima do teclado', privacy: 'Modo privacidade',
  privacy_note: '🔒 As teclas digitadas nunca são salvas no disco, registradas em log ou enviadas pela rede; o app não faz nenhuma requisição de rede e mantém na memória apenas o código da tecla atual para a animação. No modo privacidade nenhuma letra é exibida e o gato toca teclas aleatórias, então é seguro digitar senhas.',
  sec_system: 'Sistema', language: 'Idioma', autolaunch: 'Iniciar com o Windows', autolaunch_hint: 'O gato aparece onde você o deixou', quit_row: 'Fechar o app por completo', quit: 'Sair',
  github: 'Projeto no GitHub', github_hint: 'Código-fonte, versões e issues',
  tray_show: 'Mostrar gato', tray_hide: 'Ocultar gato', tray_settings: 'Configurações…', tray_lock: 'Modo bloqueado (cliques atravessam)', tray_privacy: 'Modo privacidade (sem letras)', tray_quit: 'Sair',
  lock_on: 'Desbloquear', lock_off: 'Bloquear (cliques atravessam)', dlg_folder: 'Pasta do pacote de sons (com config.json)', dlg_zip: 'Arquivo zip do pacote de sons'
}

const TR: Dict = {
  win_title: 'LittleCat Ayarları', title: 'LittleCat Ayarları', subtitle: 'Tüm değişiklikler kediye anında uygulanır.', version: 'Sürüm {v}',
  sec_coat: 'Tüy rengi', coat_black: 'Siyah', coat_siamese: 'Siyam', coat_orange: 'Sarman', coat_white: 'Beyaz', coat_grey: 'Gri', coat_calico: 'Üç renkli',
  sec_custom: 'Özel tüy rengi', f_fur: 'Tüy', f_belly: 'Karın', f_eye: 'Gözler', f_keyboard: 'Klavye', f_mouse: 'Fare', f_earInner: 'Kulak içi', f_tailTip: 'Kuyruk ucu', f_points: 'Kulak / pati / kuyruk', f_keyAccent: 'Vurgu tuşları',
  ph_name: 'Ad (örn. Hayalet)', save: 'Kaydet', saved_coats: 'Kayıtlı renkler (silmek için ×):', delete: 'Sil',
  sec_size: 'Boyut ve görünüm', size_mini: 'Mini', size_small: 'Küçük', size_medium: 'Orta', size_large: 'Büyük', scale: 'Özel ölçek', opacity: 'Pencere opaklığı', green: 'Yeşil perde modu', green_hint: 'Yayınlar için düz #00FF00 arka plan',
  sec_fat: 'Kilo', fat_normal: 'Zayıf ve normal', fat_little: 'Biraz tombul', fat_fat: 'Tombul', fat_very: 'Çok tombul', fat_body: 'Vücut (yüz de biraz dolgunlaşır)', fat_face: 'Yüz ve yanaklar (ekstra)', fat_hint: 'Genel boyutu yukarıdaki “Özel ölçek” ile değiştir.',
  sec_kbmouse: 'Klavye ve fare', kb_model: 'Klavye', kb_compact: 'Kompakt beyaz', kb_gaming: 'Oyuncu (RGB)', kb_retro: 'Retro (IBM)', kb_round: 'Yuvarlak tuşlar (daktilo)', mouse_model: 'Fare', mouse_modern: 'Modern', mouse_gaming: 'Oyuncu (RGB)', mouse_retro: 'Retro (kablolu)',
  kbmouse_hint: 'Her modelin kendi renkleri var. Özel tüy renginin klavye ve fare renkleri bunların yerine geçer.',
  sec_behavior: 'Davranış', beh_mode: 'Mod', beh_monitor: 'İzleme', beh_cat: 'Gerçek kedi',
  beh_hint: 'İzleme: Kedi seninle birlikte yazar ve tıklar. Gerçek kedi: Gözleriyle imleci takip eder, yaklaşınca onunla oynar, sıkılınca (yün yumağı, kendini yalama, ekranı tırmalama) oyalanır ve uzanarak uyur. Uyuyan kedi yalnızca üzerine 3 hızlı tıklamayla uyanır.',
  beh_sleep_mouse: 'Fare şu süre hareket etmezse uyusun', beh_sleep_play: 'Kediyle şu süre oynamazsam uyusun', beh_sleep_hint: '0 = kendi kendine hiç uyumaz. Üzerine 3 hızlı tıklamayla uyanır.', beh_catsound: 'Gerçek kedi modunda klavye sesi', unit_min: '{n} dk', val_off: 'Kapalı',
  follow: 'Gerçek fare hareket edince kedi de kendi farenesini oynatsın (İzleme modu)', locked: 'Kilit modu (tıklamalar kediden geçer)', locked_hint: 'Yalnızca küçük kilit düğmesi tıklanabilir kalır',
  position: 'Pencere konumu', position_hint: 'Taşımak için kedinin gövdesini sürükle; konum hatırlanır', reset_pos: 'Köşeye döndür',
  sec_sound: 'Ses', snd_on: 'Klavye tık sesi', snd_type: 'Ses', snd_builtin: 'Yerleşik sesler', snd_imported: 'İçe aktarılan paketler', snd_preview: 'Dinle',
  snd_import: 'Mechvibes ses paketi içe aktar', snd_import_hint: 'mechvibes.com/sound-packs adresinden bir paket (zip) indirip buraya ekle. Her iki Mechvibes biçimi de desteklenir.', snd_zip: 'zip…', snd_dir: 'klasör…',
  snd_delete_row: 'Seçili paketi uygulamadan kaldır', snd_random: 'Her tuş basışında rastgele ses', snd_random_hint: 'İçe aktarılan paketler: her basışta rastgele bir tuş sesi (özel tuşlar kendi sesini korur).',
  import_failed: 'İçe aktarma başarısız: {e}', volume: 'Ses düzeyi', purr: 'Sevilince mırlama',
  sp_cream: 'Kremsi thock', sp_blue: 'Mavi switch (tıkırtılı)', sp_brown: 'Kahverengi switch (dokunsal)', sp_red: 'Kırmızı switch (yumuşak)', sp_typewriter: 'Daktilo', sp_pop: 'Baloncuk',
  sp_topre: 'Topre tok sesi', sp_laptop: 'Dizüstü (makas)', sp_buckling: 'Yaylı (IBM)', sp_wood: 'Ahşap tıkırtı', sp_marble: 'Mermer / kristal', sp_chip: '8 bit bip',
  sec_privacy: 'Süzülen harfler ve gizlilik', letters: 'Klavyenin üstünde süzülen harfleri göster', privacy: 'Gizlilik modu',
  privacy_note: '🔒 Tuş vuruşları asla diske kaydedilmez, günlüğe yazılmaz ya da ağ üzerinden gönderilmez; uygulama hiç ağ isteği yapmaz ve animasyon için yalnızca o anki tuş kodunu bellekte tutar. Gizlilik modunda hiçbir harf gösterilmez ve kedi rastgele tuşlara basar; böylece parola yazmak güvenlidir.',
  sec_system: 'Sistem', language: 'Dil', autolaunch: 'Windows ile başlat', autolaunch_hint: 'Kedi en son bıraktığın yerde görünür', quit_row: 'Uygulamayı tamamen kapat', quit: 'Çıkış',
  github: 'GitHub’daki proje', github_hint: 'Kaynak kod, sürümler ve sorunlar',
  tray_show: 'Kediyi göster', tray_hide: 'Kediyi gizle', tray_settings: 'Ayarlar…', tray_lock: 'Kilit modu (tıklamalar geçer)', tray_privacy: 'Gizlilik modu (harfsiz)', tray_quit: 'Çıkış',
  lock_on: 'Kilidi aç', lock_off: 'Kilitle (tıklamalar geçer)', dlg_folder: 'Ses paketi klasörü (config.json içeren)', dlg_zip: 'Ses paketi zip dosyası'
}

const TABLE: Record<Lang, Dict> = { en: EN, fa: FA, es: ES, ru: RU, zh: ZH, ar: AR, fr: FR, de: DE, pt: PT, tr: TR }

export function isLang(v: unknown): v is Lang {
  return typeof v === 'string' && v in TABLE
}
export function isRtl(l: Lang): boolean {
  return !!LANGS.find((x) => x.id === l)?.rtl
}
/** Translate a key. `{name}` placeholders are replaced from `vars`. Falls back to English. */
export function t(lang: Lang, key: Key, vars?: Record<string, string | number>): string {
  let s = (TABLE[lang] ?? EN)[key] ?? EN[key]
  if (vars) for (const k in vars) s = s.replace(`{${k}}`, String(vars[k]))
  return s
}
