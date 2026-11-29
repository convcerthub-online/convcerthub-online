// Синхронно ставит тёмную тему ДО первой отрисовки (без вспышки светлой темы). Подключается сразу после <body>.
(function () { try { var s = localStorage.getItem('converthub:theme'); if (s ? s === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches) document.body.classList.add('dark'); } catch (e) { } })();
