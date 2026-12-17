/*
 * Мини-игра «Проверка сайта через поиск».
 * Показывает имитацию выдачи поисковика по запросу вида «<сайт> жулики».
 * Игрок должен вынести вердикт: мошеннический сайт / легитимный / не определить.
 *
 * data: {
 *   title, query,
 *   results: [{ title, url, snippet }],
 *   verdicts: ["...", "..."],
 *   correct: "..."   // строка из verdicts
 * }
 * done(success)
 */
window.Minigames['search-check'] = {
    init(container, data, done) {
        container.innerHTML = '';
        const panel = document.createElement('div');
        panel.style.cssText = 'background:#0d1526;padding:1.2rem;border-radius:12px;max-width:640px;width:92%;max-height:88%;overflow:auto;';

        const title = document.createElement('h3');
        title.textContent = data.title || 'Проверьте сайт в поиске';
        title.style.marginBottom = '0.8rem';
        panel.appendChild(title);

        // Имитация адресной строки браузера
        const bar = document.createElement('div');
        bar.style.cssText = 'background:#1a1a2e;border-radius:8px;padding:0.6rem 1rem;margin-bottom:1rem;color:#888;font-family:monospace;';
        bar.textContent = `🔍 ${data.query || ''}`;
        panel.appendChild(bar);

        // Результаты поиска
        const results = document.createElement('div');
        for (const r of data.results || []) {
            const card = document.createElement('div');
            card.style.cssText = 'background:#16213e;border-radius:8px;padding:0.8rem 1rem;margin-bottom:0.6rem;';
            card.innerHTML = `
                <div style="color:#7ab8ff;font-size:0.95rem;margin-bottom:0.2rem">${r.title}</div>
                <div style="color:#4caf7d;font-size:0.8rem;margin-bottom:0.3rem">${r.url}</div>
                <div style="color:#bbb;font-size:0.85rem;line-height:1.4">${r.snippet}</div>`;
            results.appendChild(card);
        }
        panel.appendChild(results);

        const hint = document.createElement('div');
        hint.style.cssText = 'color:#a0a0b8;font-size:0.85rem;margin:0.8rem 0;';
        hint.textContent = 'Основываясь на отзывах, сайт мошеннический?';
        panel.appendChild(hint);

        const verdictBox = document.createElement('div');
        verdictBox.style.cssText = 'display:flex;flex-direction:column;gap:0.5rem;';
        const feedback = document.createElement('div');
        feedback.style.cssText = 'margin-top:0.8rem;line-height:1.5;min-height:2em;';

        for (const v of data.verdicts || []) {
            const btn = document.createElement('button');
            btn.className = 'btn';
            btn.textContent = v;
            btn.onclick = () => {
                const ok = v === data.correct;
                feedback.innerHTML = ok
                    ? `<span style="color:#4caf7d">✅ Верно! ${data.explain || ''}</span>`
                    : `<span style="color:#e94560">❌ Неверно. ${data.explain || ''}</span>`;
                verdictBox.querySelectorAll('button').forEach(b => b.disabled = true);
                setTimeout(() => done(ok), 2500);
            };
            verdictBox.appendChild(btn);
        }
        panel.appendChild(verdictBox);
        panel.appendChild(feedback);

        container.appendChild(panel);
    }
};
