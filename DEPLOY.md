# Как сделать приложение общедоступным

Приложение — обычный статический сайт (PWA). Его можно бесплатно разместить одним из способов ниже.

---

## 1. GitHub Pages (бесплатно)

**Если проект уже в Git (GitHub):**

1. Создай репозиторий на [github.com](https://github.com) и залей проект:
   ```bash
   cd /Users/mikhail/Documents/expense-tracker
   git init
   git add .
   git commit -m "Budget AI PWA"
   git branch -M main
   git remote add origin https://github.com/ТВОЙ_ЛОГИН/expense-tracker.git
   git push -u origin main
   ```
2. В репозитории: **Settings** → **Pages** → Source: **Deploy from a branch**.
3. Branch: **main**, папка: **/ (root)** → Save.
4. Через 1–2 минуты сайт будет доступен по адресу:
   `https://ТВОЙ_ЛОГИН.github.io/expense-tracker/`

**Важно:** для GitHub Pages `start_url` в manifest и регистрация Service Worker должны учитывать подпапку. Если создаёшь репозиторий с именем `expense-tracker`, то базовый путь — `/expense-tracker/`. Ниже добавлена инструкция по настройке путей.

---

## 2. Netlify (бесплатно, без Git)

1. Зайди на [netlify.com](https://www.netlify.com) и зарегистрируйся.
2. Перетащи папку **expense-tracker** в зону **Drag and drop your site output folder** на главной странице Netlify.
3. Сайт получит адрес вида `https://random-name-123.netlify.app`.
4. В **Site settings** → **Change site name** можно задать своё имя, например `budget-ai` → будет `https://budget-ai.netlify.app`.

Подпапка не нужна — всё работает из корня.

---

## 3. Vercel (бесплатно)

1. Установи CLI: `npm i -g vercel`.
2. В папке проекта выполни:
   ```bash
   cd /Users/mikhail/Documents/expense-tracker
   vercel
   ```
3. Следуй подсказкам (логин, проект). Сайт получит адрес вида `https://expense-tracker-xxx.vercel.app`.

Через [vercel.com](https://vercel.com) можно подключить GitHub и деплоить автоматически при каждом `git push`.

---

## 4. Cloudflare Pages (бесплатно)

1. Зайди на [pages.cloudflare.com](https://pages.cloudflare.com).
2. **Create a project** → **Direct Upload** → загрузи содержимое папки **expense-tracker** (все файлы и папка `icons`).
3. Дам имя проекту и получишь ссылку вида `https://expense-tracker.pages.dev`.

---

## Если используешь GitHub Pages в подпапке

Если репозиторий называется `expense-tracker`, то сайт открывается по адресу `https://USERNAME.github.io/expense-tracker/`. Тогда нужно:

- В **index.html** указать базовый путь для manifest и скриптов (через `<base href="/expense-tracker/">` или относительные пути от корня репозитория).
- В **manifest.json** задать `"start_url": "/expense-tracker/index.html"`.
- В **script.js** регистрировать Service Worker с учётом пути: `navigator.serviceWorker.register("/expense-tracker/sw.js")`.

Либо создай репозиторий с именем **USERNAME.github.io** и положи проект в корень — тогда сайт будет по адресу `https://USERNAME.github.io/` и ничего менять не нужно.

---

## После публикации

- Открой сайт по полученной ссылке в браузере на телефоне или ПК.
- В Chrome (Android/Desktop): меню → **Установить приложение** / **Установить Budget AI**.
- На iPhone: Safari → кнопка **Поделиться** → **На экран „Домой“**.

После этого приложение будет открываться как обычное, в том числе при плохом интернете (благодаря Service Worker).
