# Запуск «Громадянського компаса» на GitHub Pages (`DVDmagicLAB/7class-grosv`)

Усі файли, скрипти, `.gitignore`, `package-lock.json`, YAML-конвеєр GitHub Actions, локальний Git-репозиторій із прив’язкою `origin` та передрелізні тести вже підготовлено й перевірено.

- **Репозиторій:** `https://github.com/DVDmagicLAB/7class-grosv`
- **Майбутня адреса сайту:** `https://dvdmagiclab.github.io/7class-grosv/`
- **Архівний режим (офлайн-комісія):** `https://dvdmagiclab.github.io/7class-grosv/?mode=archive`

---

## Що вже виконано автоматично

1. **Захищено `.gitignore`** — службові папки `.aistudio/`, тимчасові скріншоти, `node_modules/`, `dist/` і `.env` виключено з публічного репозиторію.
2. **Згенеровано `package-lock.json` та налаштовано `.github/workflows/deploy-pages.yml`** — при кожному оновленні гілки `main` GitHub автоматично виконує `tsc --noEmit`, 12 автотестів, збірку `npm run verify:pages`, перевірку 6 ілюстрацій + `.nojekyll` і деплой на GitHub Pages.
3. **Додано команду `npm run verify:pages`** — локальна перевірка цілісності бандлу однією командою.
4. **Ініціалізовано локальний Git (`main`)** із прив’язкою `origin → https://github.com/DVDmagicLAB/7class-grosv.git` і готовим релізним комітом.

---

## Ваші 3 короткі кроки у браузері (≈ 3 хвилини)

### Крок 1. Надішліть код у `DVDmagicLAB/7class-grosv` та увімкніть GitHub Pages
- Якщо працюєте в AI Studio: скористайтеся кнопкою **Save / Push to GitHub** у верхній панелі AI Studio (обравши репозиторій `DVDmagicLAB/7class-grosv`, гілка `main`).
- Або локально після завантаження архіву проєкту виконайте одну команду:
  ```bash
  git push -u origin main --force-with-lease
  ```
- Потім перейдіть за прямим посиланням:
  **https://github.com/DVDmagicLAB/7class-grosv/settings/pages**
  → у блоці **Build and deployment → Source** має бути **`GitHub Actions`** *(у YAML також додано `enablement: true` для автоматичної активації)*.
- Статус збірки (~60 сек): **https://github.com/DVDmagicLAB/7class-grosv/actions** — якщо ви змінили `Source` уже після останнього пушу, натисніть **Run workflow** або синхронізуйте новий коміт.

---

### Крок 2. Додайте домен у Firebase Authentication (1 клік)
- Відкрийте пряме посилання:
  **https://console.firebase.google.com/project/gen-lang-client-0159348871/authentication/settings**
- У вкладці **Authorized domains** натисніть **Add domain** і вставте точно цей рядок *(без `https://` і без `/7class-grosv`)*:
  ```text
  dvdmagiclab.github.io
  ```

---

### Крок 3. Додайте Origin у Google Cloud OAuth для Google Classroom (1 клік)
- Відкрийте пряме посилання:
  **https://console.cloud.google.com/apis/credentials?project=gen-lang-client-0159348871**
- У списку **OAuth 2.0 Client IDs** відкрийте клієнт `276261498032-g57gmiab0lcbsnhgdles456b9bo96bsm.apps.googleusercontent.com`.
- У розділі **Authorized JavaScript origins** натисніть **+ ADD URI** і вставте точно цей рядок *(з `https://`, без `/7class-grosv` і без `/` у кінці)*:
  ```text
  https://dvdmagiclab.github.io
  ```
- Натисніть **Save** (оновлюється за 1–3 хвилини).

---

## Готово! Перевірка живого сайту
Відкрийте **https://dvdmagiclab.github.io/7class-grosv/** → натисніть **«Увійти через Google»** → перевірте Панель вчителя та синхронізацію Google Classroom.
