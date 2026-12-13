(() => {
    const field = document.querySelector('.gamediv');
    const settings = document.querySelector('#game-settings');
    const setupPanel = document.querySelector('.startdiv');
    const actionButton = document.querySelector('.okok');
    const instruction = document.querySelector('.game-instruction');
    const status = document.querySelector('.sycs');
    const selectionHint = document.querySelector('.selection-hint');
    const totalInput = document.querySelector('.zqs');
    const targetInput = document.querySelector('.zzqs');
    const roundsInput = document.querySelector('.yxcs');

    const CUE_LENGTH = 1000;
    const TRACKING_LENGTH = 3000;
    const speedBySetting = { slow: 55, medium: 105, fast: 175 };

    let balls = [];
    let targets = new Set();
    let phase = 'setup';
    let phaseStartedAt = 0;
    let totalRounds = 0;
    let roundsStarted = 0;
    let roundsRemaining = 0;
    let speed = speedBySetting.medium;
    let lastFrame = 0;
    let animationFrame = 0;

    function randomBetween(min, max) {
        return min + Math.random() * (max - min);
    }

    function getFieldSize() {
        return { width: field.clientWidth, height: field.clientHeight };
    }

    function getBallSize() {
        return balls.length ? balls[0].element.getBoundingClientRect().width : 0;
    }

    function placeBall(ball, x, y) {
        ball.x = x;
        ball.y = y;
        ball.element.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    }

    function setBallState(ball, state) {
        ball.element.classList.remove('is-cue', 'is-selected', 'is-answerable', 'is-correct', 'is-missed', 'is-wrong');
        if (state) ball.element.classList.add(state);
        ball.element.setAttribute('aria-pressed', String(ball.selected));
    }

    function setPhase(nextPhase) {
        phase = nextPhase;
        field.dataset.phase = nextPhase;
    }

    function updateSelectionHint() {
        const selectedCount = balls.reduce((count, ball) => count + Number(ball.selected), 0);
        selectionHint.textContent = phase === 'answer'
            ? `已选 ${selectedCount} 个 · 目标 ${targets.size} 个`
            : '';
    }

    function chooseTargets(count) {
        const indices = balls.map((_, index) => index);
        for (let index = indices.length - 1; index > 0; index--) {
            const swapIndex = Math.floor(Math.random() * (index + 1));
            [indices[index], indices[swapIndex]] = [indices[swapIndex], indices[index]];
        }
        targets = new Set(indices.slice(0, count));
    }

    function chooseDirection(ball) {
        const angle = randomBetween(0, Math.PI * 2);
        const velocity = randomBetween(speed * 0.55, speed);
        ball.vx = Math.cos(angle) * velocity;
        ball.vy = Math.sin(angle) * velocity;
        ball.turnAt = performance.now() + randomBetween(350, 1000);
    }

    function createBalls(count) {
        field.replaceChildren();
        balls = [];
        const { width, height } = getFieldSize();
        for (let index = 0; index < count; index++) {
            const element = document.createElement('button');
            element.type = 'button';
            element.className = 'gamediv2';
            element.setAttribute('aria-label', `球 ${index + 1}`);
            element.setAttribute('aria-pressed', 'false');
            element.tabIndex = -1;
            const ball = {
                element,
                selected: false,
                x: 0,
                y: 0,
                vx: 0,
                vy: 0,
                turnAt: 0
            };
            element.addEventListener('click', () => toggleBall(ball));
            field.append(element);
            balls.push(ball);
            const ballSize = element.getBoundingClientRect().width;
            placeBall(ball,
                randomBetween(0, Math.max(0, width - ballSize)),
                randomBetween(0, Math.max(0, height - ballSize))
            );
        }
    }

    function toggleBall(ball) {
        if (phase !== 'answer') return;
        ball.selected = !ball.selected;
        setBallState(ball, ball.selected ? 'is-selected' : 'is-answerable');
        ball.element.setAttribute('aria-pressed', String(ball.selected));
        updateSelectionHint();
    }

    function beginRound() {
        if (roundsRemaining <= 0) {
            finishTraining();
            return;
        }

        roundsRemaining--;
        roundsStarted++;
        chooseTargets(Number(targetInput.value));
        balls.forEach((ball, index) => {
            ball.selected = false;
            setBallState(ball, targets.has(index) ? 'is-cue' : '');
            ball.element.tabIndex = -1;
        });

        setPhase('cue');
        phaseStartedAt = performance.now();
        lastFrame = phaseStartedAt;
        instruction.textContent = '记住亮起的红色目标';
        status.textContent = `第 ${roundsStarted} / ${totalRounds} 轮 · 目标 ${targets.size} 个`;
        actionButton.hidden = true;
        updateSelectionHint();
        cancelAnimationFrame(animationFrame);
        animationFrame = requestAnimationFrame(tick);
    }

    function startMovement(now) {
        balls.forEach(ball => {
            setBallState(ball, '');
            chooseDirection(ball);
        });
        setPhase('moving');
        phaseStartedAt = now;
        lastFrame = now;
        instruction.textContent = '持续追踪目标';
    }

    function moveBalls(now, deltaSeconds) {
        const { width, height } = getFieldSize();
        const ballSize = getBallSize();
        const maxX = Math.max(0, width - ballSize);
        const maxY = Math.max(0, height - ballSize);

        balls.forEach(ball => {
            if (now >= ball.turnAt) chooseDirection(ball);
            ball.x += ball.vx * deltaSeconds;
            ball.y += ball.vy * deltaSeconds;

            if (ball.x < 0) { ball.x = 0; ball.vx = Math.abs(ball.vx); }
            if (ball.x > maxX) { ball.x = maxX; ball.vx = -Math.abs(ball.vx); }
            if (ball.y < 0) { ball.y = 0; ball.vy = Math.abs(ball.vy); }
            if (ball.y > maxY) { ball.y = maxY; ball.vy = -Math.abs(ball.vy); }
            placeBall(ball, ball.x, ball.y);
        });
    }

    function showAnswer() {
        setPhase('answer');
        balls.forEach(ball => {
            ball.selected = false;
            setBallState(ball, 'is-answerable');
            ball.element.tabIndex = 0;
        });
        instruction.textContent = '选择你追踪的球';
        status.textContent = `第 ${roundsStarted} / ${totalRounds} 轮 · 请选择 ${targets.size} 个目标`;
        actionButton.textContent = '提交选择';
        actionButton.hidden = false;
        actionButton.disabled = false;
        updateSelectionHint();
        actionButton.focus({ preventScroll: true });
    }

    function tick(now) {
        const deltaSeconds = Math.min((now - lastFrame) / 1000, 0.04);
        lastFrame = now;

        if (phase === 'cue' && now - phaseStartedAt >= CUE_LENGTH) {
            startMovement(now);
        } else if (phase === 'moving') {
            moveBalls(now, deltaSeconds);
            if (now - phaseStartedAt >= TRACKING_LENGTH) {
                showAnswer();
                return;
            }
        }

        if (phase === 'cue' || phase === 'moving') {
            animationFrame = requestAnimationFrame(tick);
        }
    }

    function submitAnswers() {
        let correctCount = 0;
        let missedCount = 0;
        let wrongCount = 0;

        balls.forEach((ball, index) => {
            const isTarget = targets.has(index);
            if (isTarget && ball.selected) correctCount++;
            if (isTarget && !ball.selected) missedCount++;
            if (!isTarget && ball.selected) wrongCount++;

            const result = isTarget
                ? (ball.selected ? 'is-correct' : 'is-missed')
                : (ball.selected ? 'is-wrong' : '');
            setBallState(ball, result);
            ball.element.tabIndex = -1;
        });

        setPhase('review');
        instruction.textContent = '本轮结果';
        status.textContent = `命中 ${correctCount} 个 · 漏选 ${missedCount} 个 · 误选 ${wrongCount} 个`;
        selectionHint.textContent = '';
        actionButton.textContent = roundsRemaining > 0 ? '继续下一轮 →' : '完成训练';
    }

    function finishTraining() {
        cancelAnimationFrame(animationFrame);
        setPhase('done');
        instruction.textContent = '训练完成';
        status.textContent = `已完成 ${roundsStarted} 轮训练`;
        actionButton.hidden = true;
        selectionHint.textContent = '';
        setupPanel.hidden = false;
        setupPanel.querySelector('.panel-heading h2').textContent = '再练一组';
        settings.querySelector('.ks').textContent = '重新开始训练 →';
        setupPanel.scrollIntoView({
            behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
            block: 'center'
        });
    }

    function startTraining(event) {
        event.preventDefault();
        const total = Number(totalInput.value);
        const targetCount = Number(targetInput.value);
        totalInput.setCustomValidity('');
        targetInput.setCustomValidity('');
        roundsInput.setCustomValidity('');

        if (!settings.reportValidity()) return;
        if (targetCount > total) {
            targetInput.setCustomValidity('追踪目标数不能大于球的总数');
            targetInput.reportValidity();
            return;
        }

        cancelAnimationFrame(animationFrame);
        totalRounds = Number(roundsInput.value);
        roundsStarted = 0;
        roundsRemaining = totalRounds;
        const selectedSpeed = settings.querySelector('input[name="speed"]:checked').value;
        speed = speedBySetting[selectedSpeed] * (document.body.classList.contains('mobile-version') ? 1.12 : 1);

        createBalls(total);
        setupPanel.hidden = true;
        actionButton.hidden = true;
        beginRound();
    }

    function handleAction() {
        if (phase === 'answer') {
            submitAnswers();
        } else if (phase === 'review') {
            if (roundsRemaining > 0) beginRound();
            else finishTraining();
        }
    }

    targetInput.max = String(Math.min(7, Number(totalInput.value)));
    totalInput.addEventListener('input', () => {
        const maxTargets = Math.min(7, Number(totalInput.value) || 1);
        targetInput.max = String(maxTargets);
        if (Number(targetInput.value) > maxTargets) targetInput.value = String(maxTargets);
    });
    settings.addEventListener('submit', startTraining);
    actionButton.addEventListener('click', handleAction);
})();
