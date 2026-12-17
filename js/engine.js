/*
 * Движок визуальной новеллы.
 *
 * Сценарий дня — JSON-объект:
 * {
 *   "id": "day1", "title": "...", "attack": "phishing",
 *   "startNode": "wake_up",            // id первого узла (по умолчанию "start")
 *   "nodes": {
 *     "start": {
 *       "type": "scene",                 // показать фон/персонажей/реплику
 *       "background": "assets/bg/office.png",
 *       "characters": [{ "sprite": "...", "position": "left|center|right",
 *                         "altSprite": "...", "role": "instructor",
 *                         "zoom": 1.35, "anchor": "top|bottom" }],
 *       "speaker": "Имя", "text": "Реплика...",
 *       "next": "nodeId"                  // переход после клика
 *     },
 *     "nodeId": {
 *       "type": "choice",
 *       "prompt": "Что делать?",
 *       "choices": [
 *         { "text": "Вариант", "next": "...", "score": 10, "flag": "reported" }
 *       ]
 *     },
 *     "nodeId": {
 *       "type": "minigame",               // мини-игра из js/minigames/<name>.js
 *       "minigame": "phishing-email",
 *       "data": { ... },
 *       "onSuccess": "nodeId", "onFail": "nodeId",
 *       "score": 20
 *     },
 *     "nodeId": {
 *       "type": "end",                    // финал дня
 *       "result": "good|bad|neutral",
 *       "text": "Итоговая реплика"
 *     }
 *   }
 * }
 *
 * Глобальный API: VN.load(dayJson), VN.state = { score, flags: {} }
 */
const VN = (() => {
    const state = { score: 0, flags: {}, day: null, nodeId: null };
    // версия ассетов = время загрузки страницы: картинки не кэшируются между сессиями
    const ASSET_V = Date.now();
    const asset = u => (u && !u.startsWith('data:')) ? `${u}?v=${ASSET_V}` : u;

    const el = {
        stage: document.getElementById('vn-stage'),
        background: document.getElementById('vn-background'),
        characters: document.getElementById('vn-characters'),
        dialogue: document.getElementById('vn-dialogue'),
        speaker: document.getElementById('vn-speaker'),
        text: document.getElementById('vn-text'),
        choices: document.getElementById('vn-choices'),
        minigame: document.getElementById('vn-minigame'),
    };

    let typing = null; // активный typewriter-интервал

    function load(dayJson) {
        state.day = dayJson;
        state.score = 0;
        state.flags = {};
        state.nodeId = dayJson.startNode || 'start';
        el.background.style.backgroundImage = 'none';
        el.characters.innerHTML = '';
        updateHud();
        render();
    }

    function node() { return state.day.nodes[state.nodeId]; }

    function render() {
        const n = node();
        if (!n) return endDay('neutral');

        switch (n.type) {
            case 'scene': renderScene(n); break;
            case 'choice': renderChoice(n); break;
            case 'minigame': renderMinigame(n); break;
            case 'end': renderEnd(n); break;
            default: console.error('Unknown node type:', n.type);
        }
    }

    function renderScene(n) {
        if (n.background !== undefined) {
            el.background.style.backgroundImage = n.background
                ? `url('${asset(n.background)}')` : 'none';
        }
        if (n.characters) {
            renderCharacters(n.characters);
        } else if (!n.hint) {
            const guests = el.characters.querySelectorAll('img[data-role]:not([data-role=""])');
            if (guests.length) {
                guests.forEach(lateralExit);
                el.characters.querySelectorAll('.vn-character')
                    .forEach(i => i.dataset.pos = 'center');
            }
        }

        if (n.speaker !== undefined || n.text !== undefined) {
            showDialogue(n.speaker || '', n.text || '', () => go(n.next), n.hint);
        } else {
            el.dialogue.classList.add('hidden');
            go(n.next);
        }
    }

    function exitCharacter(img) {
        if (img.dataset.exiting) return;
        img.dataset.exiting = '1';
        img.style.opacity = '0';
        img.style.transform = 'translateX(-50%) translateY(40px)';
        img._exitTimer = setTimeout(() => img.remove(), 450);
    }

    function enterCharacter(img) {
        img.style.opacity = '0';
        img.style.transform = 'translateX(-50%) translateY(40px)';
        void img.offsetHeight; // форсируем reflow, чтобы transition сработал
        img.style.opacity = '';
        img.style.transform = '';
    }

    function lateralExit(img) {
        // «Конвейер»: персонаж уезжает вправо за край сцены
        if (img.dataset.exiting) return;
        img.dataset.exiting = '1';
        img.style.opacity = '0';
        img.style.transform = 'translateX(-50%) translateX(60vw)';
        img._exitTimer = setTimeout(() => img.remove(), 450);
    }

    function lateralEnter(img) {
        // новый персонаж въезжает справа на освободившееся место
        img.style.opacity = '0';
        img.style.transform = 'translateX(-50%) translateX(60vw)';
        void img.offsetHeight;
        img.style.opacity = '';
        img.style.transform = '';
    }

    function renderCharacters(chars) {
        // Удаляем только тех, кого нет в новом составе — остальные не пересоздаём,
        // чтобы картинки не мигали при смене сцен
        const wanted = new Set(chars.map(c => c.sprite));
        const lateralPositions = new Set();
        const instantPositions = new Set();
        [...el.characters.children].forEach(img => {
            if (wanted.has(img.dataset.sprite)) return;
            const pos = img.dataset.pos || 'center';
            // если на этой позиции появляется новый персонаж — меняемся
            const replacement = chars.find(c =>
                (c.position || 'center') === pos &&
                c.sprite !== img.dataset.sprite &&
                !el.characters.querySelector(`img[data-sprite="${c.sprite}"]`));
            if (replacement && pos !== 'center') {
                lateralPositions.add(pos);
                lateralExit(img);
            } else if (replacement) {
                // по центру — просто мгновенная подмена без анимации
                instantPositions.add(pos);
                img.remove();
            } else if (img.dataset.role) {
                // NPC (инструктор, гости) уезжают вправо за край сцены
                lateralExit(img);
            } else {
                exitCharacter(img);
            }
        });

        for (const c of chars) {
            let img = el.characters.querySelector(`img[data-sprite="${c.sprite}"]`);
            const isNew = !img;
            if (isNew) {
                img = document.createElement('img');
                img.className = 'vn-character';
                img.dataset.sprite = c.sprite;
                img.onerror = () => { img.style.display = 'none'; };
                el.characters.appendChild(img);
            } else if (img._exitTimer) {
                // персонаж «ушёл», но снова нужен — отменяем выход
                clearTimeout(img._exitTimer);
                img._exitTimer = null;
                delete img.dataset.exiting;
            }
            img.src = asset(c.sprite);
            img.dataset.pos = c.position || 'center';
            img.dataset.alt = c.altSprite || '';
            img.dataset.altzoom = c.altZoom || '';
            img.dataset.role = c.role || '';
            img.dataset.anchor = c.anchor || '';
            img.dataset.offsetx = c.offsetX || '';
            img.style.height = c.zoom ? `${82 * c.zoom}%` : '';
            img.style.left = c.offsetX
                ? `calc(${({ left: 25, center: 50, right: 75 })[c.position || 'center']}% + ${c.offsetX}%)`
                : '';
            img.style.opacity = c.hidden ? '0' : '';
            img.style.transform = '';
            if (isNew && !c.hidden) {
                if (lateralPositions.has(c.position || 'center')) lateralEnter(img);
                else if (!instantPositions.has(c.position || 'center')) enterCharacter(img);
            }
            el.characters.appendChild(img); // порядок как в массиве characters
        }
    }

    function showDialogue(speaker, text, onDone, hint) {
        el.choices.classList.add('hidden');
        el.minigame.classList.add('hidden');
        el.dialogue.classList.remove('hidden');
        el.dialogue.classList.toggle('hint', !!hint);
        el.speaker.textContent = speaker;
        el.text.textContent = '';

        // Спрайты с altSprite «говорят» во время вывода текста
        const altImgs = [...el.characters.querySelectorAll('img[data-alt]')]
            .filter(i => i.dataset.alt);
        altImgs.forEach(i => {
            i.dataset.base = i.src;
            i.dataset.baseHeight = i.style.height;
            i.src = asset(i.dataset.alt);
            if (i.dataset.altzoom) {
                i.style.height = `${82 * parseFloat(i.dataset.altzoom)}%`;
            }
        });
        const revertAlt = () => altImgs.forEach(i => {
            i.src = i.dataset.base;
            i.style.height = i.dataset.baseHeight;
        });

        if (typing) clearInterval(typing);
        let i = 0;
        typing = setInterval(() => {
            el.text.textContent = text.slice(0, ++i);
            if (i >= text.length) {
                clearInterval(typing);
                typing = null;
                revertAlt();
            }
        }, 20);

        el.dialogue.onclick = () => {
            if (typing) { // докрутить текст мгновенно
                clearInterval(typing);
                typing = null;
                el.text.textContent = text;
                revertAlt();
                return;
            }
            el.dialogue.onclick = null;
            onDone();
        };
    }

    function renderChoice(n) {
        el.dialogue.classList.add('hidden');
        el.choices.classList.remove('hidden');
        el.choices.innerHTML = '';

        if (n.prompt) {
            const p = document.createElement('div');
            p.className = 'vn-speaker';
            p.textContent = n.prompt;
            el.choices.appendChild(p);
        }

        for (const c of n.choices) {
            const btn = document.createElement('button');
            btn.className = 'vn-choice';
            btn.textContent = c.text;
            btn.onclick = () => {
                if (c.score) { state.score += c.score; updateHud(); }
                if (c.flag) state.flags[c.flag] = true;
                el.choices.classList.add('hidden');
                go(c.next);
            };
            el.choices.appendChild(btn);
        }
    }

    function renderMinigame(n) {
        el.dialogue.classList.add('hidden');
        el.choices.classList.add('hidden');
        el.minigame.classList.remove('hidden');
        el.minigame.innerHTML = '';

        const mod = window.Minigames?.[n.minigame];
        if (!mod) {
            console.error('Minigame not found:', n.minigame);
            return go(n.onFail || n.onSuccess);
        }

        mod.init(el.minigame, n.data || {}, (success) => {
            if (n.score && success) { state.score += n.score; updateHud(); }
            if (n.flag) state.flags[n.flag] = true;
            if (n.failFlag && !success) state.flags[n.failFlag] = true;
            el.minigame.classList.add('hidden');
            go(success ? (n.onSuccess || n.onFail) : (n.onFail || n.onSuccess));
        });
    }

    function renderEnd(n) {
        let result = n.result || 'neutral';
        if (result === 'auto') {
            const t = state.day.autoResult || { good: 60, neutral: 30 };
            result = state.score >= t.good ? 'good'
                   : state.score >= t.neutral ? 'neutral' : 'bad';
        }
        endDay(result, n.text || '');
    }

    function go(nextId) {
        if (!nextId) return endDay('neutral');
        state.nodeId = nextId;
        render();
    }

    function endDay(result, finalText = '') {
        VN.onEnd?.({ result, score: state.score, flags: { ...state.flags }, day: state.day, finalText });
    }

    function updateHud() {
        const dayEl = document.getElementById('hud-day');
        const scoreEl = document.getElementById('hud-score');
        if (dayEl) dayEl.textContent = state.day ? state.day.title : '';
        if (scoreEl) scoreEl.textContent = `Очки: ${state.score}`;
    }

    return { load, state };
})();
