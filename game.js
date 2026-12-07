"use strict";

/* =====================================================
   G1206 - CRYO GYROSCOPE
   2D HTML5 CANVAS STRATEGY GAME
===================================================== */

// ==========================================
// CANVAS AND HTML ELEMENTS
// ==========================================

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const levelDisplay = document.getElementById("levelDisplay");
const stabilityDisplay = document.getElementById("stabilityDisplay");
const supplyDisplay = document.getElementById("supplyDisplay");
const hazardDisplay = document.getElementById("hazardDisplay");
const scoreDisplay = document.getElementById("scoreDisplay");
const bestScoreDisplay = document.getElementById("bestScoreDisplay");

const gameTitle = document.getElementById("gameTitle");
const message = document.getElementById("message");

const platformDisplay = document.getElementById("platformDisplay");
const supplyDisplayText = document.getElementById("supplyDisplayText");

const leftBtn = document.getElementById("leftBtn");
const rightBtn = document.getElementById("rightBtn");
const activateBtn = document.getElementById("activateBtn");
const startBtn = document.getElementById("startBtn");
const pauseBtn = document.getElementById("pauseBtn");
const restartBtn = document.getElementById("restartBtn");
const muteBtn = document.getElementById("muteBtn");
const levelButtons = document.querySelectorAll(".level-btn");


// ==========================================
// GAME CONFIGURATION
// ==========================================

const WIDTH = canvas.width;
const HEIGHT = canvas.height;

const levels = [
    {
        name: "CRYOGENIC TRAINING VAULT",
        target: 6,
        hazards: 0,
        joltStrength: 3,
        maxTilt: 16,
        difficulty: 1
    },
    {
        name: "FROST FRACTURE VAULT",
        target: 8,
        hazards: 3,
        joltStrength: 5,
        maxTilt: 12,
        difficulty: 2
    },
    {
        name: "CRYO CORE MELTDOWN",
        target: 10,
        hazards: 5,
        joltStrength: 7,
        maxTilt: 9,
        difficulty: 3
    }
];


// ==========================================
// GAME STATE VARIABLES
// ==========================================

let status = "ready";

let currentLevel = 0;
let score = 0;
let bestScore = loadBestScore();

let stability = 100;
let supply = 100;

let ringAngle = 0;
let platformTilt = 0;
let precession = 0;

let activations = 0;
let balancedCycles = 0;

let leftFlow = 50;
let rightFlow = 50;

let animationTime = 0;
let lastJoltTime = 0;
let lastTimestamp = 0;

let keyLeft = false;
let keyRight = false;
let holdLeft = false;
let holdRight = false;

let hazards = [];
let particles = [];
let popups = [];
let shakeTime = 0;
let shakeIntensity = 0;

let isMuted = false;
let audioCtx = null;

// ==========================================
// AUDIO SYNTHESIZER
// ==========================================

function ensureAudioContext() {
    if (isMuted || typeof window === "undefined") return null;
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    if (!audioCtx) audioCtx = new AudioCtor();
    if (audioCtx.state === "suspended") {
        audioCtx.resume().catch(() => {});
    }
    return audioCtx;
}

function playTone(freq, duration, type = "sine", gainPeak = 0.07, delay = 0) {
    try {
        const ctxAudio = ensureAudioContext();
        if (!ctxAudio) return;

        const now = ctxAudio.currentTime + delay;
        const osc = ctxAudio.createOscillator();
        const gain = ctxAudio.createGain();

        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

        osc.connect(gain);
        gain.connect(ctxAudio.destination);

        osc.start(now);
        osc.stop(now + duration + 0.02);
    } catch (_err) {
        // Ignore audio errors in restricted environments
    }
}

function playSound(effect) {
    if (isMuted) return;
    if (effect === "grade") {
        playTone(523.25, 0.11, "sine", 0.07, 0);
        playTone(783.99, 0.14, "sine", 0.06, 0.06);
    } else if (effect === "jolt") {
        playTone(190, 0.15, "triangle", 0.06, 0);
    } else if (effect === "hit") {
        playTone(150, 0.22, "sawtooth", 0.08, 0);
    } else if (effect === "win") {
        playTone(523.25, 0.12, "triangle", 0.08, 0);
        playTone(659.25, 0.12, "triangle", 0.08, 0.1);
        playTone(987.77, 0.24, "triangle", 0.09, 0.2);
    } else if (effect === "lose") {
        playTone(220, 0.18, "sawtooth", 0.08, 0);
        playTone(130.81, 0.3, "sawtooth", 0.08, 0.15);
    }
}


// ==========================================
// HELPER FUNCTIONS
// ==========================================

function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

function random(min, max) {
    return Math.random() * (max - min) + min;
}

function distance(x1, y1, x2, y2) {
    return Math.hypot(x2 - x1, y2 - y1);
}

function loadBestScore() {
    try {
        const stored = Number(window.localStorage.getItem("cryo_gyroscope_best"));
        return Number.isFinite(stored) && stored > 0 ? stored : 0;
    } catch (_err) {
        return 0;
    }
}

function saveBestScore(value) {
    try {
        window.localStorage.setItem("cryo_gyroscope_best", String(value));
    } catch (_err) {
        // Ignore storage errors in restricted environments
    }
}

function updateBestScore() {
    if (score > bestScore) {
        bestScore = score;
        saveBestScore(bestScore);
    }
}


// ==========================================
// LEVEL INITIALIZATION
// ==========================================

function startLevel() {

    const level = levels[currentLevel];

    stability = 100;
    supply = 100;

    ringAngle = 0;
    platformTilt = 0;
    precession = 0;

    activations = 0;
    balancedCycles = 0;

    leftFlow = 50;
    rightFlow = 50;

    lastJoltTime = animationTime;

    hazards = [];
    particles = [];
    popups = [];
    shakeTime = 0;
    shakeIntensity = 0;

    createHazards();

    status = "playing";

    startBtn.textContent = "GAME IN PROGRESS";
    startBtn.disabled = true;
    pauseBtn.textContent = "PAUSE";
    pauseBtn.setAttribute("aria-pressed", "false");
    pauseBtn.disabled = false;

    gameTitle.textContent = level.name;

    message.textContent =
        "Align the gyroscope and stabilize the platform.";

    updateHUD();
    updateLevelButtons();
}
// ==========================================
// CREATE FROST FRACTURES
// ==========================================

function createHazards() {

    const level = levels[currentLevel];

    for (let i = 0; i < level.hazards; i++) {

        hazards.push({
            x: random(170, 830),
            y: random(280, 440),
            radius: random(18, 27),
            speed: random(0.8, 1.7) *
                (Math.random() < 0.5 ? -1 : 1),
            phase: random(0, Math.PI * 2),
            hit: false,
            hitCooldown: 0
        });

    }
}


// ==========================================
// GYROSCOPE ROTATION
// ==========================================

function changeRotation(amount) {

    if (status !== "playing") return;

    ringAngle = clamp(
        ringAngle + amount,
        -45,
        45
    );

    updateHUD();
    updateLevelButtons();
}
// ==========================================
// ACTIVATE FROST VALVE
// ==========================================

function activateMechanism() {

    if (status !== "playing") return;

    const level = levels[currentLevel];

    activations++;

    // Precession counteracts platform tilt.
    precession = ringAngle * 0.18;

    // External jolt affects the platform.
    const jolt = random(
        -level.joltStrength,
        level.joltStrength
    );

    platformTilt = clamp(
        platformTilt + jolt - precession,
        -35,
        35
    );

    // Supply throughput between two output chutes.
    leftFlow = clamp(
        50 + ringAngle * 1.1,
        0,
        100
    );

    rightFlow = 100 - leftFlow;

    const imbalance = Math.abs(leftFlow - rightFlow);

    // Balanced throughput earns points.
    let gainedScore = 25;
    if (imbalance <= 30) {

        balancedCycles++;

        gainedScore = 100;
        score += gainedScore;

        createParticles(500, 180, "#72edff", 12);

    } else {

        score += gainedScore;

    }

    // Platform stability.
    const tiltPenalty = Math.abs(platformTilt);

    if (tiltPenalty <= level.maxTilt) {

        stability = Math.min(100, stability + 3);

        gainedScore += 50;
        score += 50;
        createPopup(500, 195, `+${gainedScore} BALANCED`, "#72edff");
        playSound("grade");

    } else {

        stability -= tiltPenalty * 0.7;
        createPopup(500, 340, "PLATFORM UNSTABLE!", "#ff8d7a");
        triggerShake(5, 10);
        playSound("jolt");

    }

    // Supply decreases with poor balancing.
    supply -= imbalance * 0.035;

    supply = clamp(supply, 0, 100);

    // Reset ring gradually after activation.
    ringAngle *= 0.35;

    // Visual activation particles.
    createParticles(500, 270, "#5beaff", 15);

    updateBestScore();
    updateHUD();

    checkCollisions();

    checkGameStatus();

    if (status !== "playing") return;

    // Level completion.
    if (activations >= level.target) {

        if (balancedCycles >= Math.ceil(level.target * 0.6) &&
            stability >= 30 &&
            supply >= 20) {

            completeLevel();

        } else {

            message.textContent =
                "Not stable enough! Balance the gyroscope better.";

        }

    }

}


// ==========================================
// PLATFORM STABILIZATION
// ==========================================

function stabilizePlatform(deltaFactor = 1) {

    if (status !== "playing") return;

    const level = levels[currentLevel];

    platformTilt *= Math.pow(0.97, deltaFactor);

    if (Math.abs(platformTilt) > level.maxTilt) {

        stability -= 0.04 * level.difficulty * deltaFactor;

    }

    stability = clamp(stability, 0, 100);

}


// ==========================================
// FROST HAZARD MOVEMENT
// ==========================================

function updateHazards(deltaFactor = 1) {

    if (status !== "playing") return;

    hazards.forEach(hazard => {

        if (hazard.hitCooldown > 0) {
            hazard.hitCooldown = Math.max(0, hazard.hitCooldown - deltaFactor);
            if (hazard.hitCooldown === 0) {
                hazard.hit = false;
            }
        }

        hazard.x += hazard.speed * deltaFactor;

        hazard.y = clamp(
            hazard.y + Math.sin(animationTime * 0.02 + hazard.phase) * 0.25 * deltaFactor,
            240,
            450
        );

        if (hazard.x < 100) {
            hazard.x = 100;
            hazard.speed = Math.abs(hazard.speed);
        } else if (hazard.x > 900) {
            hazard.x = 900;
            hazard.speed = -Math.abs(hazard.speed);
        }

    });

}


// ==========================================
// COLLISION DETECTION
// ==========================================

function checkCollisions() {

    if (status !== "playing") return;

    const platformX = 500;
    const platformY = 390;

    hazards.forEach(hazard => {

        const collision = distance(
            platformX + platformTilt * 2,
            platformY,
            hazard.x,
            hazard.y
        );

        if (collision < hazard.radius + 35 &&
            !hazard.hit) {

            hazard.hit = true;
            hazard.hitCooldown = 90;

            stability -= 12;
            supply -= 5;

            createParticles(
                hazard.x,
                hazard.y,
                "#b6f5ff",
                20
            );
            createPopup(hazard.x, hazard.y - 25, "-12% FROST HIT", "#ff7a7a");
            triggerShake(7, 14);
            playSound("hit");

            message.textContent =
                "Frost fracture collision! Stability reduced.";

        }

    });

    stability = clamp(stability, 0, 100);
    supply = clamp(supply, 0, 100);

}


// ==========================================
// PARTICLE EFFECTS
// ==========================================

function createParticles(x, y, color, amount) {

    for (let i = 0; i < amount; i++) {

        particles.push({

            x: x,
            y: y,

            vx: random(-3, 3),
            vy: random(-3, 3),

            life: random(20, 40),

            color: color

        });

    }

}


function createPopup(x, y, text, color = "#8ef5ff") {
    popups.push({
        x,
        y,
        text,
        color,
        life: 48
    });
}

function triggerShake(intensity = 6, duration = 12) {
    const reducedMotion =
        typeof window !== "undefined" &&
        window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) return;

    shakeIntensity = Math.max(shakeIntensity, intensity);
    shakeTime = Math.max(shakeTime, duration);
}

function updateParticles(deltaFactor = 1) {

    particles.forEach(particle => {

        particle.x += particle.vx * deltaFactor;
        particle.y += particle.vy * deltaFactor;

        particle.life -= deltaFactor;

    });

    particles = particles.filter(
        particle => particle.life > 0
    );

    popups.forEach(popup => {
        popup.y -= 0.7 * deltaFactor;
        popup.life -= deltaFactor;
    });

    popups = popups.filter(popup => popup.life > 0);

    if (shakeTime > 0) {
        shakeTime = Math.max(0, shakeTime - deltaFactor);
        if (shakeTime === 0) shakeIntensity = 0;
    }

}


// ==========================================
// HUD UPDATE
// ==========================================

function updateHUD() {

    const level = levels[currentLevel];

    levelDisplay.textContent =
        (currentLevel + 1) + " / " + levels.length;

    stabilityDisplay.textContent =
        Math.round(stability) + "%";

    supplyDisplay.textContent =
        Math.round(supply) + "%";

    hazardDisplay.textContent =
        hazards.length;

    scoreDisplay.textContent = score;
    if (bestScoreDisplay) {
        bestScoreDisplay.textContent = bestScore;
    }

    platformDisplay.textContent =
        "Platform Tilt: " + platformTilt.toFixed(1) + "°";

    supplyDisplayText.textContent =
        "Left Chute: " + Math.round(leftFlow) +
        "% | Right Chute: " + Math.round(rightFlow) + "%";

    if (stability < 35) {

        stabilityDisplay.style.color = "#ff6666";

    } else {

        stabilityDisplay.style.color = "#ffffff";

    }

}


// ==========================================
// LEVEL COMPLETION
// ==========================================

function completeLevel() {

    status = "levelComplete";
    playSound("win");
    pauseBtn.disabled = true;
    pauseBtn.textContent = "PAUSE";

    score += 500;
    updateBestScore();

    updateHUD();

    createParticles(500, 250, "#8dfaff", 45);

    if (currentLevel < levels.length - 1) {

        gameTitle.textContent = "LEVEL COMPLETED!";

        message.textContent =
            "Excellent! Preparing the next cryogenic vault.";

        setTimeout(() => {

            if (status !== "levelComplete") return;

            currentLevel++;

            startLevel();

        }, 2500);

    } else {

        status = "won";

        startBtn.textContent = "PLAY AGAIN";
        startBtn.disabled = false;

        gameTitle.textContent = "CRYO CORE STABILIZED!";

        message.textContent =
            "Victory! You completed all three cryogenic levels. Final Score: " +
            score;

    }

}


// ==========================================
// GAME OVER
// ==========================================

function gameOver() {

    status = "lost";
    playSound("lose");

    startBtn.textContent = "TRY AGAIN";
    startBtn.disabled = false;
    pauseBtn.disabled = true;
    pauseBtn.textContent = "PAUSE";

    gameTitle.textContent = "SYSTEM FAILURE";

    message.textContent =
        "The gyroscope lost stability. Restart the level and try again.";

}


// ==========================================
// CHECK GAME STATUS
// ==========================================

function checkGameStatus() {

    if (stability <= 0 || supply <= 0) {

        gameOver();

    }

}


// ==========================================
// DRAW BACKGROUND
// ==========================================

function drawBackground() {

    const gradient = ctx.createLinearGradient(
        0, 0, 0, HEIGHT
    );

    gradient.addColorStop(0, "#102e43");
    gradient.addColorStop(1, "#061522");

    ctx.fillStyle = gradient;

    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Background grid.
    ctx.strokeStyle = "#23465a";
    ctx.lineWidth = 1;

    for (let x = 0; x < WIDTH; x += 50) {

        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, HEIGHT);
        ctx.stroke();

    }

    for (let y = 0; y < HEIGHT; y += 50) {

        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(WIDTH, y);
        ctx.stroke();

    }

    // Cryogenic mist motes
    for (let i = 0; i < 10; i++) {
        const mistY = 580 - ((animationTime * 0.65 + i * 62) % 540);
        const mistX = 65 + i * 95 + Math.sin(animationTime * 0.03 + i) * 20;
        ctx.fillStyle = "rgba(142, 245, 255, 0.25)";
        ctx.beginPath();
        ctx.arc(mistX, mistY, 2 + (i % 3), 0, Math.PI * 2);
        ctx.fill();
    }

    // Frozen vault title.
    ctx.fillStyle = "#bcefff";
    ctx.font = "bold 22px Arial";

    ctx.fillText("CRYOGENIC STORAGE VAULT", 30, 40);

}


// ==========================================
// DRAW GYROSCOPE
// ==========================================

function drawGyroscope() {

    const centerX = 500;
    const centerY = 260;

    ctx.save();

    ctx.translate(centerX, centerY);

    // Outer rotating ring.
    ctx.rotate(ringAngle * Math.PI / 180);

    ctx.strokeStyle = "#43d8ff";
    ctx.lineWidth = 13;

    ctx.beginPath();
    ctx.arc(0, 0, 115, 0, Math.PI * 2);
    ctx.stroke();

    // Inner ring with gentle precession spin.
    ctx.strokeStyle = "#8ef5ff";
    ctx.lineWidth = 8;

    ctx.beginPath();
    ctx.ellipse(
        0, 0, 75, 110, 0.5 + animationTime * 0.015, 0, Math.PI * 2
    );
    ctx.stroke();

    // Gimbal nodes.
    const nodePositions = [
        [0, -115],
        [115, 0],
        [0, 115],
        [-115, 0]
    ];

    nodePositions.forEach(position => {

        ctx.fillStyle = "#baf8ff";

        ctx.beginPath();

        ctx.arc(
            position[0],
            position[1],
            12,
            0,
            Math.PI * 2
        );

        ctx.fill();

    });

    ctx.restore();

    // Central frost valve.
    ctx.fillStyle = "#146b91";

    ctx.beginPath();
    ctx.arc(centerX, centerY, 38, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#a1f3ff";
    ctx.lineWidth = 5;

    ctx.beginPath();
    ctx.arc(centerX, centerY, 27, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 13px Arial";
    ctx.textAlign = "center";

    ctx.fillText("VALVE", centerX, centerY + 5);

    // Alignment safe-zone arc (|ringAngle| <= 13.6 keeps chute imbalance <= 30%)
    const arcRadius = 136;
    const maxSpan = 45 * Math.PI / 180;
    const safeSpan = 13.6 * Math.PI / 180;
    const ringSafe = Math.abs(ringAngle) <= 13.6;

    ctx.strokeStyle = "#1d4559";
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(centerX, centerY, arcRadius, -Math.PI / 2 - maxSpan, -Math.PI / 2 + maxSpan);
    ctx.stroke();

    ctx.strokeStyle = "#4be39b";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(centerX, centerY, arcRadius, -Math.PI / 2 - safeSpan, -Math.PI / 2 + safeSpan);
    ctx.stroke();

    const pointerAngle = -Math.PI / 2 + ringAngle * Math.PI / 180;
    ctx.fillStyle = ringSafe ? "#8effc8" : "#ff9d5c";
    ctx.beginPath();
    ctx.arc(
        centerX + Math.cos(pointerAngle) * arcRadius,
        centerY + Math.sin(pointerAngle) * arcRadius,
        6,
        0,
        Math.PI * 2
    );
    ctx.fill();

    ctx.fillStyle = ringSafe ? "#a9f5ff" : "#ffb480";
    ctx.font = "bold 13px Arial";
    ctx.fillText(`RING: ${ringAngle.toFixed(1)}°`, centerX, centerY - 148);

    ctx.textAlign = "left";

}


// ==========================================
// DRAW TILTING PLATFORM
// ==========================================

function drawPlatform() {

    const level = levels[currentLevel];
    const tiltSafe = Math.abs(platformTilt) <= level.maxTilt;

    ctx.save();

    ctx.translate(500, 410);

    ctx.rotate(platformTilt * Math.PI / 180);

    // Platform body.
    ctx.fillStyle = tiltSafe ? "#637d8e" : "#8e5858";

    ctx.fillRect(-260, -12, 520, 25);

    // Platform top.
    ctx.fillStyle = tiltSafe ? "#b5eaff" : "#ff9b9b";

    ctx.fillRect(-260, -12, 520, 5);

    // Platform supports.
    ctx.fillStyle = "#344e60";

    ctx.fillRect(-210, 13, 30, 65);
    ctx.fillRect(180, 13, 30, 65);

    // Energy orb.
    const orbPulse = 17 + Math.sin(animationTime * 0.08) * 2.5;
    ctx.fillStyle = tiltSafe ? "#56e8ff" : "#ff8d7a";
    ctx.shadowColor = tiltSafe ? "#56e8ff" : "#ff8d7a";
    ctx.shadowBlur = 18;

    ctx.beginPath();
    ctx.arc(0, -35, orbPulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur = 0;

    ctx.restore();

}


// ==========================================
// DRAW OUTPUT CHUTES
// ==========================================

function drawOutputChutes() {

    const imbalance = Math.abs(leftFlow - rightFlow);
    const isBalanced = imbalance <= 30;

    // Conduit pipes feeding each chute
    ctx.strokeStyle = isBalanced ? "rgba(64, 217, 255, 0.35)" : "rgba(255, 165, 92, 0.45)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(290, 485);
    ctx.lineTo(170, 500);
    ctx.moveTo(710, 485);
    ctx.lineTo(830, 500);
    ctx.stroke();

    const chutes = [
        {
            x: 90,
            value: leftFlow,
            name: "LEFT CHUTE"
        },
        {
            x: 750,
            value: rightFlow,
            name: "RIGHT CHUTE"
        }
    ];

    chutes.forEach(chute => {

        ctx.fillStyle = "#263f50";

        ctx.fillRect(chute.x, 500, 160, 30);

        ctx.fillStyle = isBalanced ? "#40d9ff" : "#ff9d5c";

        ctx.fillRect(
            chute.x,
            500,
            160 * chute.value / 100,
            30
        );

        // Ideal 50% balance notch
        ctx.strokeStyle = "#e9faff";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(chute.x + 80, 496);
        ctx.lineTo(chute.x + 80, 534);
        ctx.stroke();

        ctx.strokeStyle = "#4fa4c4";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(chute.x, 500, 160, 30);

        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 13px Arial";

        ctx.fillText(
            chute.name + " " + Math.round(chute.value) + "%",
            chute.x,
            490
        );

    });

}


// ==========================================
// DRAW FROST FRACTURES
// ==========================================

function drawHazards() {

    hazards.forEach(hazard => {

        ctx.save();

        ctx.translate(hazard.x, hazard.y);

        ctx.fillStyle = hazard.hit ? "#516a78" : "#b4f5ff";

        ctx.strokeStyle = "#5edcff";
        ctx.lineWidth = 3;

        ctx.beginPath();

        ctx.moveTo(-hazard.radius, -hazard.radius);
        ctx.lineTo(0, -hazard.radius * 0.4);
        ctx.lineTo(hazard.radius, -hazard.radius);
        ctx.lineTo(hazard.radius * 0.4, 0);
        ctx.lineTo(hazard.radius, hazard.radius);
        ctx.lineTo(0, hazard.radius * 0.4);
        ctx.lineTo(-hazard.radius, hazard.radius);
        ctx.lineTo(-hazard.radius * 0.4, 0);

        ctx.closePath();

        ctx.fill();
        ctx.stroke();

        ctx.restore();

    });

}


// ==========================================
// DRAW PARTICLES
// ==========================================

function drawParticles() {

    particles.forEach(particle => {

        ctx.globalAlpha = clamp(particle.life / 40, 0, 1);

        ctx.fillStyle = particle.color;

        ctx.beginPath();

        ctx.arc(
            particle.x,
            particle.y,
            3,
            0,
            Math.PI * 2
        );

        ctx.fill();

    });

    popups.forEach(popup => {
        ctx.globalAlpha = Math.min(1, popup.life / 18);
        ctx.fillStyle = popup.color;
        ctx.font = "bold 14px Arial";
        ctx.textAlign = "center";
        ctx.fillText(popup.text, popup.x, popup.y);
    });

    ctx.textAlign = "left";
    ctx.globalAlpha = 1;

}


// ==========================================
// DRAW LEVEL INFORMATION
// ==========================================

function drawLevelInformation() {

    const level = levels[currentLevel];
    const minBalanced = Math.ceil(level.target * 0.6);

    ctx.fillStyle = "#d5f5ff";
    ctx.font = "bold 16px Arial";

    ctx.fillText(
        "TARGET ACTIVATIONS: " + level.target,
        30,
        80
    );

    ctx.fillText(
        "COMPLETED: " + activations,
        30,
        105
    );

    ctx.fillText(
        `BALANCED CYCLES: ${balancedCycles} / ${minBalanced}`,
        30,
        130
    );

    // Top-right Stability and Supply canvas bars
    const barX = 770;
    const barW = 200;

    ctx.fillStyle = "#163547";
    ctx.fillRect(barX, 28, barW, 12);
    ctx.fillStyle = stability > 50 ? "#4be39b" : stability > 25 ? "#ffb347" : "#ff5a5a";
    ctx.fillRect(barX, 28, barW * stability / 100, 12);
    ctx.fillStyle = "#bcefff";
    ctx.font = "bold 11px Arial";
    ctx.fillText(`STABILITY ${Math.round(stability)}%`, barX, 22);

    ctx.fillStyle = "#163547";
    ctx.fillRect(barX, 62, barW, 12);
    ctx.fillStyle = supply > 50 ? "#43d8ff" : supply > 25 ? "#ffb347" : "#ff5a5a";
    ctx.fillRect(barX, 62, barW * supply / 100, 12);
    ctx.fillStyle = "#bcefff";
    ctx.fillText(`SUPPLY ${Math.round(supply)}%`, barX, 56);

}


// ==========================================
// MAIN RENDER FUNCTION
// ==========================================

function render() {

    ctx.save();
    if (shakeTime > 0) {
        ctx.translate(
            (Math.random() - 0.5) * shakeIntensity * 2,
            (Math.random() - 0.5) * shakeIntensity * 2
        );
    }

    drawBackground();

    drawLevelInformation();

    drawGyroscope();

    drawPlatform();

    drawOutputChutes();

    drawHazards();

    drawParticles();

    ctx.restore();

    if (status === "paused") {
        ctx.fillStyle = "rgba(6, 21, 34, 0.72)";
        ctx.fillRect(0, 0, WIDTH, HEIGHT);

        ctx.fillStyle = "#75e4ff";
        ctx.font = "bold 40px Arial";
        ctx.textAlign = "center";
        ctx.fillText("PAUSED", WIDTH / 2, 285);

        ctx.fillStyle = "#d5f5ff";
        ctx.font = "16px Arial";
        ctx.fillText("Press P, Esc, or RESUME to continue", WIDTH / 2, 325);
        ctx.textAlign = "left";
    }

}


// ==========================================
// GAME UPDATE
// ==========================================

function update(deltaFactor = 1) {

    if (status === "playing") {

        animationTime += deltaFactor;

        updateRotationControls(deltaFactor);

        stabilizePlatform(deltaFactor);

        updateHazards(deltaFactor);

        updateParticles(deltaFactor);

        // Periodic external jolts.
        if (animationTime - lastJoltTime > 180) {

            const level = levels[currentLevel];

            platformTilt = clamp(
                platformTilt + random(-level.joltStrength, level.joltStrength),
                -35,
                35
            );
            createPopup(500, 355, "EXTERNAL JOLT!", "#ffd166");
            triggerShake(4, 8);
            playSound("jolt");

            lastJoltTime = animationTime;

        }

        checkCollisions();

        checkGameStatus();

        updateHUD();

    } else {

        updateParticles(deltaFactor);

    }

}


// ==========================================
// GAME LOOP
// ==========================================

function gameLoop(timestamp = 0) {

    const deltaMs = lastTimestamp
        ? Math.min(timestamp - lastTimestamp, 40)
        : 16.6667;
    const deltaFactor = deltaMs / 16.6667;

    if (timestamp) {
        lastTimestamp = timestamp;
    }

    update(deltaFactor);

    render();

    requestAnimationFrame(gameLoop);

}


// ==========================================
// KEYBOARD CONTROLS
// ==========================================

function updateRotationControls(deltaFactor = 1) {
    if (status !== "playing") return;

    const step = 0.75 * deltaFactor;
    if (keyLeft || holdLeft) {
        ringAngle = clamp(ringAngle - step, -45, 45);
    }
    if (keyRight || holdRight) {
        ringAngle = clamp(ringAngle + step, -45, 45);
    }
}

document.addEventListener("keydown", event => {

    if (
        event.key === "ArrowLeft" ||
        event.key.toLowerCase() === "a"
    ) {

        event.preventDefault();
        keyLeft = true;
        if (!event.repeat) changeRotation(-4);

    }

    if (
        event.key === "ArrowRight" ||
        event.key.toLowerCase() === "d"
    ) {

        event.preventDefault();
        keyRight = true;
        if (!event.repeat) changeRotation(4);

    }

    if (event.code === "Space") {

        event.preventDefault();
        if (event.repeat) return;

        activateMechanism();

    }

    if (event.code === "Enter" && !event.repeat) {
        event.preventDefault();
        handleStartAction();
    }

    if (event.code === "KeyR" && !event.repeat) {
        event.preventDefault();
        restartCurrentLevel();
    }

    if ((event.code === "KeyP" || event.code === "Escape") && !event.repeat) {
        event.preventDefault();
        togglePause();
    }

});

document.addEventListener("keyup", event => {
    if (
        event.key === "ArrowLeft" ||
        event.key.toLowerCase() === "a"
    ) {
        keyLeft = false;
    }

    if (
        event.key === "ArrowRight" ||
        event.key.toLowerCase() === "d"
    ) {
        keyRight = false;
    }
});

window.addEventListener("blur", () => {
    keyLeft = false;
    keyRight = false;
    holdLeft = false;
    holdRight = false;
});


// ==========================================
// BUTTON CONTROLS
// ==========================================

leftBtn.addEventListener("pointerdown", () => {
    holdLeft = true;
    changeRotation(-4);
});
leftBtn.addEventListener("pointerup", () => { holdLeft = false; });
leftBtn.addEventListener("pointerleave", () => { holdLeft = false; });
leftBtn.addEventListener("pointercancel", () => { holdLeft = false; });

rightBtn.addEventListener("pointerdown", () => {
    holdRight = true;
    changeRotation(4);
});
rightBtn.addEventListener("pointerup", () => { holdRight = false; });
rightBtn.addEventListener("pointerleave", () => { holdRight = false; });
rightBtn.addEventListener("pointercancel", () => { holdRight = false; });

activateBtn.addEventListener("click", () => {
    activateMechanism();
});

function handleStartAction() {

    if (status === "ready") {

        startLevel();

    } else if (status === "won" || status === "lost") {

        restartGame();

    }

}

function togglePause() {
    if (status === "playing") {
        status = "paused";
        keyLeft = false;
        keyRight = false;
        holdLeft = false;
        holdRight = false;
        pauseBtn.textContent = "RESUME";
        pauseBtn.setAttribute("aria-pressed", "true");
        gameTitle.textContent = "SYSTEM PAUSED";
        message.textContent = "Cryo vault paused. Press P or RESUME to continue.";
    } else if (status === "paused") {
        status = "playing";
        pauseBtn.textContent = "PAUSE";
        pauseBtn.setAttribute("aria-pressed", "false");
        gameTitle.textContent = levels[currentLevel].name;
        message.textContent = "Align the gyroscope and stabilize the platform.";
    }
}

function updateLevelButtons() {
    levelButtons.forEach(btn => {
        const idx = Number(btn.dataset.level);
        const isActive = idx === currentLevel;
        btn.classList.toggle("active", isActive);
        btn.setAttribute("aria-pressed", String(isActive));
    });
}

levelButtons.forEach(btn => {
    btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.level);
        if (!Number.isInteger(idx) || idx < 0 || idx >= levels.length) return;
        currentLevel = idx;
        if (status === "ready") score = 0;
        startLevel();
    });
});

function toggleMute() {
    isMuted = !isMuted;
    muteBtn.textContent = isMuted ? "SOUND: OFF" : "SOUND: ON";
    muteBtn.setAttribute("aria-pressed", String(isMuted));
}

muteBtn.addEventListener("click", toggleMute);

pauseBtn.addEventListener("click", togglePause);

startBtn.addEventListener("click", handleStartAction);

function restartCurrentLevel() {
    if (status === "ready" || status === "won") {
        restartGame();
        return;
    }

    startLevel();
}

restartBtn.addEventListener("click", restartCurrentLevel);


// ==========================================
// MOUSE CONTROLS
// ==========================================

canvas.addEventListener("click", event => {

    if (status !== "playing") return;

    const rect = canvas.getBoundingClientRect();

    const scaleX = WIDTH / rect.width;
    const scaleY = HEIGHT / rect.height;

    const mouseX = (event.clientX - rect.left) * scaleX;
    const mouseY = (event.clientY - rect.top) * scaleY;

    if (mouseY < 340) {

        if (mouseX < WIDTH / 2) {

            changeRotation(-5);

        } else {

            changeRotation(5);

        }

    } else {

        activateMechanism();

    }

});


// ==========================================
// RESTART GAME
// ==========================================

function restartGame() {

    currentLevel = 0;

    score = 0;

    startLevel();

}


// ==========================================
// INITIALIZE GAME
// ==========================================

function initializeGame() {

    status = "ready";

    currentLevel = 0;

    score = 0;

    stability = 100;
    supply = 100;

    gameTitle.textContent =
        "CRYOGENIC TRAINING VAULT";

    message.textContent =
        "Press START GAME to begin your gyroscope challenge.";

    updateHUD();

    render();

}


// ==========================================
// START APPLICATION
// ==========================================

initializeGame();

gameLoop();
