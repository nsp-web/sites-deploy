# Публикация лендингов

Редакторы работают в [elena-sites](https://github.com/nsp-web/elena-sites), [irina-sites](https://github.com/nsp-web/irina-sites) и [urusel-sites](https://github.com/nsp-web/urusel-sites). Репозиторий публикации им не нужен.

GitHub Actions сверяет коммиты веток `main` раз в 15 минут. Ручной запуск: **Actions → Sync published landing pages → Run workflow**. Список каталогов для каждого автора задан в `sources.json`. Сборщик копирует статические файлы и не запускает скрипты авторских репозиториев. Остальные страницы в `public/` не перезаписываются.

Для Timeweb: репозиторий `nsp-web/sites-deploy`, ветка `main`, формат **HTML/CSS/JS**, путь до директории проекта `public`. При подключении интеграции GitHub доступ нужен только к этому репозиторию. Перед переключением действующего приложения проверьте прежние пути страниц на техническом адресе.
