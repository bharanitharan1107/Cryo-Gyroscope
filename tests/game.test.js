"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function createMockElement(id = "") {
    const classes = new Set();
    const attrs = {};
    const listeners = {};
    return {
        id,
        textContent: "",
        disabled: false,
        dataset: {},
        style: {},
        classList: {
            toggle(name, force) {
                if (force === undefined) {
                    if (classes.has(name)) classes.delete(name);
                    else classes.add(name);
                } else if (force) {
                    classes.add(name);
                } else {
                    classes.delete(name);
                }
            },
            contains(name) {
                return classes.has(name);
            }
        },
        setAttribute(k, v) {
            attrs[k] = String(v);
        },
        getAttribute(k) {
            return attrs[k];
        },
        addEventListener(type, fn) {
            listeners[type] = listeners[type] || [];
            listeners[type].push(fn);
        },
        dispatch(type, event = {}) {
            for (const fn of listeners[type] || []) fn(event);
        }
    };
}

function createMockContext2D() {
    const gradient = { addColorStop() {} };
    return {
        fillStyle: "",
        strokeStyle: "",
        lineWidth: 1,
        lineCap: "butt",
        font: "",
        textAlign: "left",
        shadowColor: "",
        shadowBlur: 0,
        globalAlpha: 1,
        clearRect() {},
        fillRect() {},
        strokeRect() {},
        beginPath() {},
        closePath() {},
        moveTo() {},
        lineTo() {},
        arc() {},
        ellipse() {},
        fill() {},
        stroke() {},
        fillText() {},
        save() {},
        restore() {},
        translate() {},
        rotate() {},
        createLinearGradient() { return gradient; },
        createRadialGradient() { return gradient; }
    };
}

function loadGameSandbox() {
    const ids = [
        "levelDisplay",
        "stabilityDisplay",
        "supplyDisplay",
        "hazardDisplay",
        "scoreDisplay",
        "bestScoreDisplay",
        "gameTitle",
        "message",
        "platformDisplay",
        "supplyDisplayText",
        "leftBtn",
        "rightBtn",
        "activateBtn",
        "startBtn",
        "pauseBtn",
        "restartBtn",
        "muteBtn"
    ];

    const elements = Object.fromEntries(ids.map(id => [id, createMockElement(id)]));
    const canvas = createMockElement("gameCanvas");
    canvas.width = 1000;
    canvas.height = 600;
    canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1000, height: 600 });
    canvas.getContext = () => createMockContext2D();
    elements.gameCanvas = canvas;

    const levelBtns = [0, 1, 2].map(i => {
        const btn = createMockElement(`level-${i}`);
        btn.dataset.level = String(i);
        return btn;
    });

    const storage = new Map();
    const docListeners = {};

    const sandbox = {
        Math,
        Number,
        String,
        Array,
        Object,
        console,
        setTimeout,
        clearTimeout,
        requestAnimationFrame: () => 1,
        document: {
            getElementById: id => elements[id] || createMockElement(id),
            querySelectorAll: selector => (selector === ".level-btn" ? levelBtns : []),
            addEventListener(type, fn) {
                docListeners[type] = docListeners[type] || [];
                docListeners[type].push(fn);
            }
        },
        window: {
            localStorage: {
                getItem: k => (storage.has(k) ? storage.get(k) : null),
                setItem: (k, v) => storage.set(k, String(v))
            },
            matchMedia: () => ({ matches: false }),
            addEventListener() {}
        }
    };

    const code = fs.readFileSync(path.join(__dirname, "..", "game.js"), "utf8");
    vm.runInNewContext(code, sandbox, { filename: "game.js" });

    return { sandbox, elements, levelBtns, storage };
}

test("initializes in ready state with 3 cryogenic levels", () => {
    const { sandbox, elements } = loadGameSandbox();
    assert.equal(vm.runInContext("status", sandbox), "ready");
    assert.equal(vm.runInContext("levels.length", sandbox), 3);
    assert.equal(elements.levelDisplay.textContent, "1 / 3");
    assert.equal(elements.stabilityDisplay.textContent, "100%");
    assert.equal(elements.supplyDisplay.textContent, "100%");
});

test("changeRotation clamps ringAngle within [-45, 45]", () => {
    const { sandbox } = loadGameSandbox();
    sandbox.startLevel();
    sandbox.changeRotation(90);
    assert.equal(vm.runInContext("ringAngle", sandbox), 45);
    sandbox.changeRotation(-150);
    assert.equal(vm.runInContext("ringAngle", sandbox), -45);
});

test("activateMechanism balances chutes, scores points, and persists bestScore", () => {
    const { sandbox, storage } = loadGameSandbox();
    sandbox.startLevel();
    vm.runInContext("ringAngle = 0; platformTilt = 0;", sandbox);
    sandbox.activateMechanism();

    assert.equal(vm.runInContext("activations", sandbox), 1);
    assert.equal(vm.runInContext("balancedCycles", sandbox), 1);
    assert.equal(vm.runInContext("score", sandbox), 150);
    assert.equal(storage.get("cryo_gyroscope_best"), "150");
});

test("hazard collision reduces stability/supply and resets after cooldown", () => {
    const { sandbox } = loadGameSandbox();
    vm.runInContext("currentLevel = 1;", sandbox);
    sandbox.startLevel();

    vm.runInContext(
        "platformTilt = 0; hazards = [{ x: 500, y: 390, radius: 20, speed: 0, phase: 0, hit: false, hitCooldown: 0 }];",
        sandbox
    );
    sandbox.checkCollisions();

    assert.equal(vm.runInContext("stability", sandbox), 88);
    assert.equal(vm.runInContext("supply", sandbox), 95);
    assert.equal(vm.runInContext("hazards[0].hit", sandbox), true);

    sandbox.updateHazards(95);
    assert.equal(vm.runInContext("hazards[0].hit", sandbox), false);
});

test("restartCurrentLevel keeps current level and resets stats", () => {
    const { sandbox } = loadGameSandbox();
    vm.runInContext("currentLevel = 2;", sandbox);
    sandbox.startLevel();
    vm.runInContext("stability = 40; activations = 4;", sandbox);

    sandbox.restartCurrentLevel();
    assert.equal(vm.runInContext("currentLevel", sandbox), 2);
    assert.equal(vm.runInContext("stability", sandbox), 100);
    assert.equal(vm.runInContext("activations", sandbox), 0);
});

test("pause, mute, win, and gameOver transitions update state cleanly", () => {
    const { sandbox, elements } = loadGameSandbox();
    sandbox.startLevel();

    sandbox.togglePause();
    assert.equal(vm.runInContext("status", sandbox), "paused");
    assert.equal(elements.pauseBtn.getAttribute("aria-pressed"), "true");

    sandbox.togglePause();
    assert.equal(vm.runInContext("status", sandbox), "playing");
    assert.equal(elements.pauseBtn.getAttribute("aria-pressed"), "false");

    sandbox.toggleMute();
    assert.equal(vm.runInContext("isMuted", sandbox), true);
    assert.equal(elements.muteBtn.getAttribute("aria-pressed"), "true");

    vm.runInContext("currentLevel = 2;", sandbox);
    sandbox.completeLevel();
    assert.equal(vm.runInContext("status", sandbox), "won");
    assert.equal(elements.startBtn.textContent, "PLAY AGAIN");

    sandbox.gameOver();
    assert.equal(vm.runInContext("status", sandbox), "lost");
    assert.equal(elements.startBtn.textContent, "TRY AGAIN");
});
