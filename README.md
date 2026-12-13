# Стена благодарности — Cloudflare edition

Анонимная стена коротких благодарностей. Бесплатные записи доступны 24 часа, читать стену можно без регистрации. Хранилище — Cloudflare D1, backend — Cloudflare Worker, frontend — React + Vite.

## Реализовано
- Публикация благодарности до 200 символов.
- Необязательные ник (до 30 символов) и ссылка http/https (до 300 символов).
- Истечение бесплатной записи через 24 часа.
- Сортировка новых и популярных записей.
- Сердечки с атомарным SQL increment.
- Ограничение частоты публикаций и лайков по хешу IP.
- Нет аккаунтов, комментариев, Stripe или аналитики текста.

Оплата за постоянное закрепление намеренно выключена.

## Локальный запуск
Нужен Node.js 20.19+ или 22.12+.
1. npm install
2. Создай D1 database и вставь database_id в wrangler.jsonc.
3. Создай .dev.vars на основе .dev.vars.example и задай длинную случайную IP_HASH_SALT.
4. npm run db:migrate:local
5. npm run dev

## Cloudflare
1. Cloudflare Dashboard → Workers & Pages → D1 SQL Database → Create database.
2. Назови базу stena-blagodarnosti.
3. Вставь Database ID в wrangler.jsonc вместо PASTE_D1_DATABASE_ID_HERE.
4. Выполни npm run db:migrate:remote.
5. В настройках Worker добавь секрет IP_HASH_SALT (не публикуй его).
6. Подключи GitHub repository к Workers & Pages. Build: npm run build; deploy: npx wrangler deploy.
7. Проверь D1 binding с именем DB и открой выданный workers.dev адрес.

## Важно
- В проекте нет Stripe и приёма платежей.
- MVP-фильтр ненормативной лексики не заменяет модерацию.
- Для крупного проекта добавь Cron Trigger для очистки истёкших записей.
- Перед публичным запуском проверь политику конфиденциальности, условия и местные требования.
