const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const TILE_SIZE = 32;
const GRID_WIDTH = 25;
const GRID_HEIGHT = 18;

// Audio setup
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playSound(frequency, duration, type = 'sine') {
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    
    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    
    oscillator.frequency.setValueAtTime(frequency, audioCtx.currentTime);
    oscillator.type = type;
    
    gainNode.gain.setValueAtTime(0.3, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + duration);
    
    oscillator.start(audioCtx.currentTime);
    oscillator.stop(audioCtx.currentTime + duration);
}

function playMoveSound() {
    playSound(200, 0.1);
}

function playCollectSound() {
    playSound(800, 0.3, 'triangle');
}

function playRockFallSound() {
    playSound(100, 0.2, 'sawtooth');
}

function playDigSound() {
    playSound(150, 0.1, 'square');
}

function playLevelUpSound() {
    playSound(600, 0.5, 'sine');
    setTimeout(() => playSound(800, 0.5, 'sine'), 100);
}

function playGameOverSound() {
    playSound(200, 1.0, 'sawtooth');
}

function playHitSound() {
    playSound(300, 0.3, 'square');
}

let gameGrid = [];
let player = { x: 1, y: 1 };
let score = 0;
let lives = 3;
let level = 1;
let totalDiamonds = 0;
let collectedDiamonds = 0;
let keys = {};
let animationFrame = 0;
let gameState = 'start';
let physicsCounter = 0;
const PHYSICS_UPDATE_RATE = 5; // Update physics every 5 frames
let playerMoveCooldown = 0;
const PLAYER_MOVE_RATE = 20; // Move every 20 frames (300% slower)

// Handle key presses
document.addEventListener('keydown', (e) => {
    keys[e.code] = true;
});

document.addEventListener('keyup', (e) => {
    keys[e.code] = false;
});

function movePlayer(dx, dy) {
    let newX = player.x + dx;
    let newY = player.y + dy;
    
    if (newX >= 0 && newX < GRID_WIDTH && newY >= 0 && newY < GRID_HEIGHT) {
        let tile = gameGrid[newY][newX];
        if (tile === 'rock') {
            // Try to push the rock
            let pushX = newX + dx;
            let pushY = newY + dy;
            if (pushX >= 0 && pushX < GRID_WIDTH && pushY >= 0 && pushY < GRID_HEIGHT && gameGrid[pushY][pushX] === 'empty') {
                // Push the rock
                gameGrid[pushY][pushX] = 'rock';
                gameGrid[newY][newX] = 'empty';
                playMoveSound();
                player.x = newX;
                player.y = newY;
            }
            // If can't push, don't move
            return;
        }
        if (tile === 'diamond') {
            score += 10;
            collectedDiamonds++;
            gameGrid[newY][newX] = 'empty';
            updateUI();
            playCollectSound();
            // Check for level completion
            if (collectedDiamonds >= Math.floor(totalDiamonds * 0.8)) {
                level++;
                playLevelUpSound();
                resetGame();
            }
        } else if (tile === 'dirt') {
            gameGrid[newY][newX] = 'empty';
            playDigSound();
        } else {
            playMoveSound();
        }
        player.x = newX;
        player.y = newY;
    }
}

function updateUI() {
    document.getElementById('score').textContent = `Score: ${score} | Level: ${level}`;
    document.getElementById('lives').textContent = `Lives: ${lives}`;
}

function resetGame() {
    collectedDiamonds = 0;
    player = { x: 1, y: 1 };
    initGrid();
    updateUI();
}

function updatePhysics() {
    let newGrid = gameGrid.map(row => [...row]);
    
    for (let y = GRID_HEIGHT - 2; y >= 0; y--) {
        for (let x = 0; x < GRID_WIDTH; x++) {
            if (gameGrid[y][x] === 'rock' || gameGrid[y][x] === 'diamond') {
                if (gameGrid[y + 1][x] === 'empty') {
                    // Check if falling onto player
                    if (y + 1 === player.y && x === player.x) {
                        lives--;
                        updateUI();
                        playHitSound();
                        if (lives <= 0) {
                            gameState = 'gameOver';
                            playGameOverSound();
                        }
                        // Still move the rock
                    }
                    newGrid[y + 1][x] = gameGrid[y][x];
                    newGrid[y][x] = 'empty';
                    playRockFallSound();
                } else if (gameGrid[y + 1][x] === 'rock' || gameGrid[y + 1][x] === 'diamond') {
                    // Try to roll left
                    if (x > 0 && gameGrid[y][x - 1] === 'empty' && gameGrid[y + 1][x - 1] === 'empty') {
                        newGrid[y][x - 1] = gameGrid[y][x];
                        newGrid[y][x] = 'empty';
                    }
                    // Try to roll right
                    else if (x < GRID_WIDTH - 1 && gameGrid[y][x + 1] === 'empty' && gameGrid[y + 1][x + 1] === 'empty') {
                        newGrid[y][x + 1] = gameGrid[y][x];
                        newGrid[y][x] = 'empty';
                    }
                }
            }
        }
    }
    
    gameGrid = newGrid;
}

// Initialize grid with dirt
function initGrid() {
    totalDiamonds = 0;
    for (let y = 0; y < GRID_HEIGHT; y++) {
        gameGrid[y] = [];
        for (let x = 0; x < GRID_WIDTH; x++) {
            gameGrid[y][x] = 'dirt';
        }
    }
    
    // Difficulty based on level
    let numChambers = Math.min(3 + Math.floor(level / 2), 6);
    let rocksPerChamber = 2 + level;
    let diamondsPerChamber = 2 + Math.floor(level / 2);
    
    // Create chambers
    for (let c = 0; c < numChambers; c++) {
        let chamberX = 2 + c * 5;
        let chamberY = 2 + c * 4;
        let chamberW = 4;
        let chamberH = 4;
        
        // Chamber area
        for (let y = chamberY; y < chamberY + chamberH; y++) {
            for (let x = chamberX; x < chamberX + chamberW; x++) {
                if (x < GRID_WIDTH && y < GRID_HEIGHT) {
                    gameGrid[y][x] = 'empty';
                }
            }
        }
        
        // Add rocks and diamonds
        for (let r = 0; r < rocksPerChamber; r++) {
            let rx = chamberX + Math.floor(Math.random() * chamberW);
            let ry = chamberY + Math.floor(Math.random() * chamberH);
            if (rx < GRID_WIDTH && ry < GRID_HEIGHT) {
                gameGrid[ry][rx] = 'rock';
                // Empty space below
                if (ry + 1 < GRID_HEIGHT) gameGrid[ry + 1][rx] = 'empty';
            }
        }
        
        for (let d = 0; d < diamondsPerChamber; d++) {
            let dx = chamberX + Math.floor(Math.random() * chamberW);
            let dy = chamberY + Math.floor(Math.random() * chamberH);
            if (dx < GRID_WIDTH && dy < GRID_HEIGHT && gameGrid[dy][dx] === 'empty') {
                gameGrid[dy][dx] = 'diamond';
                totalDiamonds++;
                // Empty space below
                if (dy + 1 < GRID_HEIGHT) gameGrid[dy + 1][dx] = 'empty';
            }
        }
    }
    
    // Connecting tunnels
    for (let x = 1; x < GRID_WIDTH - 1; x++) {
        gameGrid[1][x] = 'empty';
    }
    
    // Player start position
    player.x = 1;
    player.y = 1;
}

function render() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    if (gameState === 'start') {
        ctx.fillStyle = '#fff';
        ctx.font = '48px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('Boulder Dash Clone', canvas.width / 2, canvas.height / 2 - 50);
        ctx.font = '24px Arial';
        ctx.fillText('Press SPACE to start', canvas.width / 2, canvas.height / 2 + 50);
    } else if (gameState === 'playing') {
        // Draw grid
        for (let y = 0; y < GRID_HEIGHT; y++) {
            for (let x = 0; x < GRID_WIDTH; x++) {
                let tile = gameGrid[y][x];
                if (tile === 'empty') {
                    ctx.fillStyle = '#000000';
                } else if (tile === 'dirt') {
                    // Gradient for dirt
                    let gradient = ctx.createLinearGradient(x * TILE_SIZE, y * TILE_SIZE, x * TILE_SIZE + TILE_SIZE, y * TILE_SIZE + TILE_SIZE);
                    gradient.addColorStop(0, '#8B4513');
                    gradient.addColorStop(1, '#654321');
                    ctx.fillStyle = gradient;
                } else if (tile === 'rock') {
                    // Rock with texture
                    ctx.fillStyle = '#696969';
                    ctx.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
                    ctx.fillStyle = '#555555';
                    ctx.fillRect(x * TILE_SIZE + 2, y * TILE_SIZE + 2, TILE_SIZE - 4, TILE_SIZE - 4);
                    ctx.strokeStyle = '#333';
                    ctx.strokeRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
                    continue; // Skip normal stroke
                } else if (tile === 'diamond') {
                    // Sparkling diamond
                    ctx.fillStyle = '#FFD700';
                    ctx.shadowColor = '#FFD700';
                    ctx.shadowBlur = 15 + Math.sin(animationFrame * 0.1) * 5;
                    ctx.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
                    ctx.shadowBlur = 0;
                    ctx.strokeStyle = '#FFD700';
                    ctx.strokeRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
                    continue;
                }
                
                ctx.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
                ctx.strokeStyle = '#333';
                ctx.strokeRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
            }
        }
        
        // Draw player
        let playerGradient = ctx.createRadialGradient(
            player.x * TILE_SIZE + TILE_SIZE / 2, player.y * TILE_SIZE + TILE_SIZE / 2, 0,
            player.x * TILE_SIZE + TILE_SIZE / 2, player.y * TILE_SIZE + TILE_SIZE / 2, TILE_SIZE / 2
        );
        playerGradient.addColorStop(0, `hsl(${animationFrame % 360}, 100%, 70%)`);
        playerGradient.addColorStop(1, `hsl(${animationFrame % 360}, 100%, 30%)`);
        ctx.fillStyle = playerGradient;
        ctx.fillRect(player.x * TILE_SIZE, player.y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.strokeRect(player.x * TILE_SIZE, player.y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
        ctx.lineWidth = 1;
    } else if (gameState === 'gameOver') {
        ctx.fillStyle = '#fff';
        ctx.font = '48px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('Game Over', canvas.width / 2, canvas.height / 2 - 50);
        ctx.font = '24px Arial';
        ctx.fillText(`Final Score: ${score}`, canvas.width / 2, canvas.height / 2);
        ctx.fillText('Press SPACE to restart', canvas.width / 2, canvas.height / 2 + 50);
    }
}

function gameLoop() {
    // Handle input
    if (gameState === 'playing') {
        playerMoveCooldown--;
        if (playerMoveCooldown <= 0) {
            if (keys['ArrowUp'] || keys['KeyW']) {
                movePlayer(0, -1);
                playerMoveCooldown = PLAYER_MOVE_RATE;
            } else if (keys['ArrowDown'] || keys['KeyS']) {
                movePlayer(0, 1);
                playerMoveCooldown = PLAYER_MOVE_RATE;
            } else if (keys['ArrowLeft'] || keys['KeyA']) {
                movePlayer(-1, 0);
                playerMoveCooldown = PLAYER_MOVE_RATE;
            } else if (keys['ArrowRight'] || keys['KeyD']) {
                movePlayer(1, 0);
                playerMoveCooldown = PLAYER_MOVE_RATE;
            }
        }
        
        physicsCounter++;
        if (physicsCounter >= PHYSICS_UPDATE_RATE) {
            updatePhysics();
            physicsCounter = 0;
        }
    }
    
    if (keys['Space']) {
        if (gameState === 'start' || gameState === 'gameOver') {
            resetGame();
            gameState = 'playing';
        }
        keys['Space'] = false; // Prevent holding
    }
    
    render();
    animationFrame++;
    requestAnimationFrame(gameLoop);
}

// Initialize and start
initGrid();
updateUI();
gameLoop();