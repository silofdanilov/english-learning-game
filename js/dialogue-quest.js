class DialogueQuestGame {
    constructor() {
        this.playerMaxHp = 100;
        this.enemyMaxHp = 100;
        this.playerHp = 100;
        this.enemyHp = 100;
        
        this.currentClass = '5';
        this.currentWord = null;
        this.isBattleActive = false;
        this.projectileTimer = null;
        
        // Speech recognition (копия логики из game.js для автономности)
        this.recognition = null;
        this.voskRecognizer = null;
        this.useVosk = false;
        this.voskReady = false;
        this.isListening = false;

        this.initSpeechRecognition();
        this.setupEventListeners();
    }

    async initSpeechRecognition() {
        try {
            if (window.Vosk && typeof Vosk.createModel === 'function') {
                // Упрощенная загрузка Vosk (можно указать путь к модели)
                // const model = await Vosk.createModel('data/model/');
                // this.voskRecognizer = model;
                // this.voskReady = true;
                // this.useVosk = true;
            }
        } catch (e) {
            console.warn('Vosk недоступен, используем Web Speech API');
        }

        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (SpeechRecognition) {
            this.recognition = new SpeechRecognition();
            this.recognition.lang = 'en-US';
            this.recognition.continuous = false;
            this.recognition.interimResults = false;

            this.recognition.onresult = (event) => {
                const spoken = event.results[0][0].transcript.toLowerCase().trim();
                document.getElementById('speechText').textContent = `Сказано: "${spoken}"`;
                this.checkAnswer(spoken);
            };

            this.recognition.onerror = (event) => {
                this.stopListening();
                document.getElementById('speechText').textContent = 'Ошибка микрофона. Введите вручную.';
            };

            this.recognition.onend = () => {
                this.isListening = false;
                document.getElementById('micButton').classList.remove('listening');
            };
        }
    }

    setupEventListeners() {
        document.getElementById('startButton').addEventListener('click', () => this.startBattle());
        document.getElementById('micButton').addEventListener('click', () => this.toggleListening());
        document.getElementById('classSelect').addEventListener('change', (e) => {
            this.currentClass = e.target.value;
        });

        const ti = document.getElementById('textInput');
        const tb = document.getElementById('checkTextBtn');
        tb.addEventListener('click', () => {
            const val = ti.value.toLowerCase().trim();
            if (val) {
                this.checkAnswer(val);
                ti.value = '';
            }
        });
        ti.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') tb.click();
        });
    }

    async startBattle() {
        const loaded = await englishDB.loadFromFile('data/english_db.json');
        if (!loaded) {
            alert('Не удалось загрузить базу данных!');
            return;
        }

        document.getElementById('startScreen').style.display = 'none';
        this.playerHp = this.playerMaxHp;
        this.enemyHp = this.enemyMaxHp;
        this.isBattleActive = true;
        this.updateHealthBars();
        
        setTimeout(() => this.enemyTurn(), 1000);
    }

    enemyTurn() {
        if (!this.isBattleActive) return;

        // Получаем случайное слово из выбранного класса
        const words = englishDB.getWordsByQuarter(this.currentClass, '1'); // Можно усложнить, беря разные четверти
        this.currentWord = words[Math.floor(Math.random() * words.length)].english;

        document.getElementById('currentTarget').textContent = `Гоблин кричит: "${this.currentWord}"!`;
        document.getElementById('speechText').textContent = 'Быстро произнеси или введи это слово!';

        this.spawnEnemyProjectile(this.currentWord);
        
        // Автозапуск прослушивания для удобства
        this.startListening();
    }

    spawnEnemyProjectile(wordText) {
        const container = document.getElementById('projectiles-container');
        const projectile = document.createElement('div');
        projectile.className = 'projectile word-attack';
        projectile.textContent = wordText;
        projectile.id = 'active-projectile';
        container.appendChild(projectile);

        // Таймер: если игрок не успел за 3 секунды, получает урон
        this.projectileTimer = setTimeout(() => {
            if (document.getElementById('active-projectile')) {
                this.playerTakeDamage(20);
                this.clearProjectile();
                document.getElementById('currentTarget').textContent = 'Не успел! Гоблин смеется.';
                setTimeout(() => this.enemyTurn(), 1500);
            }
        }, 3000); // 3 секунды на ответ
    }

    checkAnswer(spoken) {
        if (!this.isBattleActive || !this.currentWord) return;

        const normalizedSpoken = spoken.replace(/[.,!?]/g, '').trim().toLowerCase();
        const normalizedTarget = this.currentWord.toLowerCase();

        if (normalizedSpoken === normalizedTarget || normalizedSpoken.includes(normalizedTarget)) {
            // Успех!
            clearTimeout(this.projectileTimer);
            this.clearProjectile();
            this.playerAttack();
        } else {
            document.getElementById('speechText').textContent = `Неверно! Попробуй еще: "${this.currentWord}"`;
            // Можно добавить штраф за неправильную попытку, но пока оставим мягким
        }
    }

    playerAttack() {
        document.getElementById('currentTarget').textContent = 'Отличная контратака! 🧱';
        
        // Анимация блока
        const container = document.getElementById('projectiles-container');
        const block = document.createElement('div');
        block.className = 'projectile block-attack';
        block.textContent = '🧱';
        container.appendChild(block);

        // Урон врагу через 0.8с (время анимации полета)
        setTimeout(() => {
            block.remove();
            this.enemyTakeDamage(25); // 4 попадания для победы
            
            if (this.enemyHp <= 0) {
                this.winBattle();
            } else {
                setTimeout(() => this.enemyTurn(), 1000);
            }
        }, 800);
    }

    playerTakeDamage(amount) {
        this.playerHp = Math.max(0, this.playerHp - amount);
        this.updateHealthBars();
        
        const playerEl = document.getElementById('player');
        playerEl.classList.add('damage-flash');
        setTimeout(() => playerEl.classList.remove('damage-flash'), 300);

        if (this.playerHp <= 0) {
            this.loseBattle();
        }
    }

    enemyTakeDamage(amount) {
        this.enemyHp = Math.max(0, this.enemyHp - amount);
        this.updateHealthBars();

        const enemyEl = document.getElementById('enemy');
        enemyEl.classList.add('damage-flash');
        setTimeout(() => enemyEl.classList.remove('damage-flash'), 300);
    }

    clearProjectile() {
        const proj = document.getElementById('active-projectile');
        if (proj) proj.remove();
    }

    updateHealthBars() {
        const pPct = (this.playerHp / this.playerMaxHp) * 100;
        const ePct = (this.enemyHp / this.enemyMaxHp) * 100;
        
        document.getElementById('playerHpBar').style.width = `${pPct}%`;
        document.getElementById('playerHpText').textContent = `${this.playerHp}/${this.playerMaxHp}`;
        
        document.getElementById('enemyHpBar').style.width = `${ePct}%`;
        document.getElementById('enemyHpText').textContent = `${this.enemyHp}/${this.enemyMaxHp}`;
    }

    toggleListening() {
        if (this.isListening) this.stopListening();
        else this.startListening();
    }

    startListening() {
        if (this.recognition && !this.isListening) {
            this.isListening = true;
            document.getElementById('micButton').classList.add('listening');
            try { this.recognition.start(); } catch(e) {}
        }
    }

    stopListening() {
        this.isListening = false;
        document.getElementById('micButton').classList.remove('listening');
        if (this.recognition) {
            try { this.recognition.stop(); } catch(e) {}
        }
    }

    winBattle() {
        this.isBattleActive = false;
        this.stopListening();
        document.getElementById('winScreen').style.display = 'flex';
    }

    loseBattle() {
        this.isBattleActive = false;
        this.stopListening();
        document.getElementById('loseScreen').style.display = 'flex';
    }
}

window.addEventListener('DOMContentLoaded', () => {
    window.battleGame = new DialogueQuestGame();
});
