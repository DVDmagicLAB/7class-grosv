# Інструкція з розгортання «Громадянського компаса» на GitHub Pages

> **Важливо про GitHub Packages vs GitHub Pages:**
> Розділ **GitHub Packages** (Maven, NuGet, RubyGems, npm, Containers) призначений для публікації бібліотек коду та Docker-образів — для нашого вебзастосунку він **не потрібен**.
> Для публікації живого сайту використовується **GitHub Pages** у зв’язці з **GitHub Actions (YAML)**.

---

## Які не-TypeScript файли вже додано в проєкт

1. **`.github/workflows/deploy-pages.yml` (YAML)** — автоматичний конвеєр: при кожному `git push` у гілку `main` GitHub самостійно перевіряє TypeScript, запускає всі 12 юніт-тестів, збирає продакшн-бандл `dist/` з відносними шляхами (`VITE_BASE_PATH=./`) і публікує сайт на GitHub Pages.
2. **`public/.nojekyll`** — маркер, який вимикає обробку Jekyll на GitHub Pages, щоб усі зображення й ресурси віддавалися без втрат.
3. **`firebase-applet-config.json` (JSON)** — публічна клієнтська конфігурація Firebase (`gen-lang-client-0159348871`, іменована база `ai-studio-06535dc1-3e30-4541-a75e-8f48b3fbf976`). Її безпечно зберігати у репозиторії, адже доступ контролюється правилами `firestore.rules`.
4. **`firestore.rules`** — правила безпеки бази даних (деплояться окремо лише при їх зміні).

---

## Крок 1. Завантаження коду в репозиторій GitHub

1. Створіть новий **публічний** репозиторій на GitHub (наприклад, `civic-compass-7`), оскільки на безкоштовному тарифі GitHub Pages працює для публічних репозиторіїв.
2. Переконайтеся, що у репозиторій **НЕ** потрапляють локальні файли `.env`, `node_modules/` та `dist/` (вони в `.gitignore`).
3. Завантажте код у гілку `main`:
   ```bash
   git init
   git branch -M main
   git add .
   git commit -m "Initial release: Civic Compass 7 with Classroom sync"
   git remote add origin https://github.com/<ваш-логін>/<назва-репозиторію>.git
   git push -u origin main
   ```

---

## Крок 2. Увімкнення GitHub Pages (один раз)

1. Відкрийте ваш репозиторій на GitHub → вкладка **Settings** → у лівому меню **Pages**.
2. У блоці **Build and deployment** виберіть:
   - **Source:** `GitHub Actions` *(не «Deploy from a branch»!)*.
3. Перейдіть на вкладку **Actions** у репозиторії → оберіть workflow **Deploy to GitHub Pages** → якщо перший запуск ще не почався, натисніть **Run workflow**.
4. Через ~60 секунд сайт стане доступним за адресою:
   ```text
   https://<ваш-логін>.github.io/<назва-репозиторію>/
   ```
   *(Наприклад: `https://dvdavydenko.github.io/civic-compass-7/`)*

---

## Крок 3. Дозвіл домену у Firebase Authentication (обов’язково!)

Без цього кроку кнопка «Увійти через Google» видаватиме помилку `auth/unauthorized-domain`.

1. Відкрийте [Firebase Console](https://console.firebase.google.com/) → проєкт **`gen-lang-client-0159348871`**.
2. У лівому меню відкрийте **Build → Authentication → Settings → Authorized domains**.
3. Натисніть **Add domain** і введіть **лише домен** *(без `https://` і без назви репозиторію)*:
   ```text
   <ваш-логін>.github.io
   ```
   *(Наприклад: `dvdavydenko.github.io`)*
4. Натисніть **Add**.

---

## Крок 4. Дозвіл origin у Google Cloud OAuth (для Google Classroom і Google Drive)

1. Відкрийте [Google Cloud Console → Credentials](https://console.cloud.google.com/apis/credentials?project=gen-lang-client-0159348871).
2. У розділі **OAuth 2.0 Client IDs** відкрийте ваш Web client ID.
3. У блоці **Authorized JavaScript origins** натисніть **+ ADD URI** і введіть **кореневу адресу** *(важливо: з `https://`, БЕЗ назви репозиторію і БЕЗ `/` у кінці!)*:
   ```text
   https://<ваш-логін>.github.io
   ```
4. Натисніть **Save** *(зміни набувають чинності протягом 1–5 хвилин)*.

---

## Крок 5. Перевірка OAuth Consent Screen для учнів із `@gmail.com`

1. У Google Cloud Console відкрийте **APIs & Services → OAuth consent screen → Audience**.
2. Якщо статус застосунку **Testing**, підключатися до Google Classroom зможуть лише адреси, додані вручну в **Test users** (до 100 акаунтів — для 1–3 класів по 25–30 учнів цього часто вистачає на старті!).
3. Для відкритого входу будь-яких особистих `@gmail.com` акаунтів без списку Test users переведіть статус на **Publish app** (для `classroom.*` і `drive.file` учні побачать стандартне попередження «Google hasn't verified this app» → «Advanced → Go to ...», доки додаток не пройде верифікацію Google, або ж можна вести список Test users для вашого класу).

---

## Крок 6. Контрольний чекліст після публікації

- [ ] Головна сторінка відкривається по HTTPS, відображається ілюстрація компаса та шрифти.
- [ ] Перемикач «Світла / Темна» тема працює без зламаного контрасту.
- [ ] Вхід через Google працює без помилки `unauthorized-domain`.
- [ ] У Панелі вчителя завантажується журнал Firestore, працює публікація завдання в Classroom, імпорт JSON і передача чернеток оцінок.
- [ ] За адресою `https://<ваш-логін>.github.io/<назва-репозиторію>/?mode=archive` відкривається автономний Архівний режим комісії (PIN за замовчуванням `2026`).
