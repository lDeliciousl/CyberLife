/*
 * Мини-игра «Фишинговое письмо».
 * Игрок должен отметить все настоящие признаки фишинга.
 * data.items: [{ id, label, correct, explain }]
 * done(success) — успех, если отмечены все correct и ни одного лишнего.
 */
window.Minigames['phishing-email'] = {
    init(container, data, done) {
        container.innerHTML = '';
        const panel = document.createElement('div');
        panel.style.cssText = 'background:#16213e;padding:1.5rem;border-radius:12px;max-width:600px;width:90%;max-height:85%;overflow:auto;';

        const title = document.createElement('h3');
        title.textContent = data.title || 'Найдите признаки фишинга';
        title.style.marginBottom = '1rem';
        panel.appendChild(title);

        const selected = new Set();
        const items = [];

        for (const item of data.items) {
            const btn = document.createElement('button');
            btn.className = 'vn-choice';
            btn.textContent = item.label;
            btn.onclick = () => {
                if (selected.has(item.id)) {
                    selected.delete(item.id);
                    btn.style.borderColor = '#0f3460';
                } else {
                    selected.add(item.id);
                    btn.style.borderColor = '#ffd700';
                }
            };
            items.push({ item, btn });
            panel.appendChild(btn);
        }

        const result = document.createElement('div');
        result.style.cssText = 'margin-top:1rem;line-height:1.5;';
        panel.appendChild(result);

        const submit = document.createElement('button');
        submit.className = 'btn btn-primary';
        submit.textContent = 'Проверить';
        submit.onclick = () => {
            const pickedCorrect = items.filter(({ item }) => selected.has(item.id) && item.correct);
            const pickedWrong = items.filter(({ item }) => selected.has(item.id) && !item.correct);
            const missed = items.filter(({ item }) => item.correct && !selected.has(item.id));

            const success = pickedWrong.length === 0 && missed.length === 0;

            result.innerHTML = items.map(({ item }) => {
                const state = !selected.has(item.id) ? ''
                    : item.correct ? '✅ Верно: ' : '❌ Лишнее: ';
                return `<div style="margin:0.4rem 0">${state}${item.explain}</div>`;
            }).join('');

            submit.disabled = true;
            setTimeout(() => done(success), 2500);
        };
        panel.appendChild(submit);

        container.appendChild(panel);
    }
};
