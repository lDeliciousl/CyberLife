/* Точка входа: экраны, загрузка дней, интеграция с API прогресса. */

const screens = {
    'screen-title': document.getElementById('screen-title'),
    'screen-days': document.getElementById('screen-days'),
    'screen-game': document.getElementById('screen-game'),
};

function showScreen(id) {
    Object.values(screens).forEach(s => s.classList.remove('active'));
    screens[id].classList.add('active');
}

async function loadDaysIndex() {
    const res = await fetch('content/days.json?v=' + Date.now());
    return res.json();
}

async function loadDay(dayId) {
    const res = await fetch(`content/${dayId}.json?v=` + Date.now());
    return res.json();
}

let allDays = [];
let currentDayId = null;

async function init() {
    allDays = await loadDaysIndex();
    const days = allDays;
    const list = document.getElementById('days-list');

    days.forEach((d, i) => {
        const card = document.createElement('div');
        card.className = 'day-card';
        card.innerHTML = `<span>${d.title}</span><span class="attack-tag">${d.attack}</span>`;
        card.onclick = () => startDay(d.id);
        dayCards[d.id] = card;
        if (localStorage.getItem(`cybertrainer:${d.id}`)) markDayCompleted(d.id);
        list.appendChild(card);
    });

    document.getElementById('btn-start').onclick = () => startDay(days[0].id);
    document.getElementById('btn-days').onclick = () => showScreen('screen-days');
    document.getElementById('btn-quit').onclick = () => showScreen('screen-days');

    const fsBtn = document.getElementById('btn-fullscreen');
    if (!document.documentElement.requestFullscreen) {
        fsBtn.style.display = 'none'; // iOS Safari не поддерживает Fullscreen API
    } else {
        fsBtn.onclick = () => {
            if (document.fullscreenElement) document.exitFullscreen();
            else document.documentElement.requestFullscreen();
        };
        document.addEventListener('fullscreenchange', () => {
            fsBtn.textContent = document.fullscreenElement ? '✕' : '⛶';
        });
    }
    document.querySelectorAll('.btn-back').forEach(b =>
        b.onclick = () => showScreen(b.dataset.screen));
}

function showStats(day, result, score, flags) {
    const overlay = document.getElementById('stats-overlay');
    document.getElementById('stats-title').textContent = day.title;
    document.getElementById('stats-score').textContent =
        `Результат: ${result}   |   Очки: ${score}`;

    const list = document.getElementById('stats-list');
    list.innerHTML = '';
    let passed = 0, failed = 0;

    for (const a of day.attacks || []) {
        const ok = (a.pass || []).some(f => flags[f]);
        const bad = !ok && (a.fail || []).some(f => flags[f]);
        const li = document.createElement('li');
        if (ok) { passed++; li.className = 'stat-ok'; li.textContent = `✓ ${a.name} — отражена`; }
        else if (bad) { failed++; li.className = 'stat-fail'; li.textContent = `✗ ${a.name} — пропущена`; }
        else { li.className = 'stat-unknown'; li.textContent = `— ${a.name} — не встречена`; }
        list.appendChild(li);
    }

    const total = (day.attacks || []).length;
    if (total) {
        const sum = document.createElement('li');
        sum.style.cssText = 'margin-top:0.6rem;font-weight:bold;border-top:1px solid #0f3460;padding-top:0.6rem;';
        sum.textContent = `Итого: отражено ${passed} из ${total}` + (failed ? `, пропущено ${failed}` : '');
        list.appendChild(sum);
    }

    overlay.classList.remove('hidden');
    document.getElementById('stats-close').onclick = () => overlay.classList.add('hidden');
}

const dayCards = {};

function markDayCompleted(dayId) {
    const card = dayCards[dayId];
    if (card && !card.querySelector('.check')) {
        const s = document.createElement('span');
        s.className = 'check';
        s.textContent = '✓';
        card.appendChild(s);
    }
}

async function startDay(dayId) {
    currentDayId = dayId;
    const day = await loadDay(dayId);
    showScreen('screen-game');

    VN.onEnd = async ({ result, score, flags, day, finalText }) => {
        // локальное сохранение
        localStorage.setItem(`cybertrainer:${dayId}`, JSON.stringify({ result, score, flags }));
        markDayCompleted(dayId);
        // серверный прогресс
        try {
            await fetch('/api/progress', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    playerName: 'guest',
                    dayId,
                    score,
                    maxScore: 100,
                    result,
                    completedAt: new Date().toISOString(),
                }),
            });
        } catch { /* сервер недоступен — не критично */ }

        showStats(day, result, score, flags);
        showScreen('screen-days');
    };

    VN.load(day);
}

init();
