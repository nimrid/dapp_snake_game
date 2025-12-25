// Next, React
import React, { FC, useState, useEffect, useRef, useMemo } from 'react';
import pkg from '../../../package.json';

// ❌ DO NOT EDIT ANYTHING ABOVE THIS LINE

export const HomeView: FC = () => {
  return (
    <div className="flex min-h-screen flex-col bg-black text-white">
      {/* HEADER – fake Scrolly feed tabs */}
      <header className="flex items-center justify-center border-b border-white/10 py-3">
        <div className="flex items-center gap-2 rounded-full bg-white/5 px-2 py-1 text-[11px]">
          <button className="rounded-full bg-slate-900 px-3 py-1 font-semibold text-white">
            Feed
          </button>
          <button className="rounded-full px-3 py-1 text-slate-400">
            Casino
          </button>
          <button className="rounded-full px-3 py-1 text-slate-400">
            Kids
          </button>
        </div>
      </header>

      {/* MAIN – central game area (phone frame) */}
      <main className="flex flex-1 items-center justify-center px-4 py-3">
        <div className="relative aspect-[9/16] w-full max-w-sm overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-b from-slate-900 via-slate-950 to-slate-900 shadow-[0_0_40px_rgba(56,189,248,0.35)]">
          {/* Fake “feed card” top bar inside the phone */}
          <div className="flex items-center justify-between px-3 py-2 text-[10px] text-slate-400">
            <span className="rounded-full bg-white/5 px-2 py-1 text-[9px] uppercase tracking-wide">
              Scrolly Game
            </span>
            <span className="text-[9px] opacity-70">#NoCodeJam</span>
          </div>

          {/* The game lives INSIDE this phone frame */}
          <div className="flex h-[calc(100%-26px)] flex-col items-center justify-start px-3 pb-3 pt-1">
            <GameSandbox />
          </div>
        </div>
      </main>

      {/* FOOTER – tiny version text */}
      <footer className="flex h-5 items-center justify-center border-t border-white/10 px-2 text-[9px] text-slate-500">
        <span>Scrolly · v{pkg.version}</span>
      </footer>
    </div>
  );
};

// ✅ THIS IS THE ONLY PART YOU EDIT FOR THE JAM
// Replace this entire GameSandbox component with the one AI generates.
// Keep the name `GameSandbox` and the `FC` type.
const GameSandbox: FC = () => {
  // --- CONFIG ---
  const GRID_SIZE = 15;
  const SPEED_START = 140; 
  
  // Colors (Nokia 3310 Palette)
  const COLOR_BG = '#9eb29a';
  const COLOR_PIXEL = '#1f2e1f';

  // --- MAZE DEFINITION (Appears at Score 100) ---
  const MAZE_WALLS = [
    // Top Left L
    {x: 3, y: 3}, {x: 4, y: 3}, {x: 3, y: 4},
    // Top Right L
    {x: 11, y: 3}, {x: 10, y: 3}, {x: 11, y: 4},
    // Bottom Left L
    {x: 3, y: 11}, {x: 4, y: 11}, {x: 3, y: 10},
    // Bottom Right L
    {x: 11, y: 11}, {x: 10, y: 11}, {x: 11, y: 10},
    // Center Obstacle
    {x: 7, y: 4}, {x: 7, y: 10} 
  ];

  // --- STATE ---
  const [gameState, setGameState] = React.useState<'MENU' | 'PLAYING' | 'GAME_OVER'>('MENU');
  const [snake, setSnake] = React.useState<{x: number, y: number}[]>([]);
  const [food, setFood] = React.useState<{x: number, y: number}>({x: 5, y: 5});
  const [score, setScore] = React.useState(0);
  const [highScore, setHighScore] = React.useState(0);
  const [direction, setDirection] = React.useState<'UP' | 'DOWN' | 'LEFT' | 'RIGHT'>('UP');
  
  // Visual state for level up flash
  const [isLevelUp, setIsLevelUp] = React.useState(false);

  // --- REFS ---
  const directionRef = React.useRef<'UP' | 'DOWN' | 'LEFT' | 'RIGHT'>('UP');
  const gameLoopRef = React.useRef<NodeJS.Timeout | null>(null);
  const snakeRef = React.useRef<{x: number, y: number}[]>([]);
  const foodRef = React.useRef<{x: number, y: number}>({x: 5, y: 5});
  const scoreRef = React.useRef(0);

  // --- AUDIO ENGINE ---
  const playTone = (type: 'EAT' | 'CRASH' | 'LEVEL_UP') => {
    if (typeof window === 'undefined' || !window.AudioContext) return;
    
    const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.connect(gain);
    gain.connect(ctx.destination);

    const now = ctx.currentTime;

    if (type === 'EAT') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(600, now);
      osc.frequency.exponentialRampToValueAtTime(1000, now + 0.08);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.08);
      osc.start();
      osc.stop(now + 0.1);
    } else if (type === 'CRASH') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.exponentialRampToValueAtTime(40, now + 0.4);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
      osc.start();
      osc.stop(now + 0.4);
    } else if (type === 'LEVEL_UP') {
      // Arpeggio
      osc.type = 'square';
      gain.gain.value = 0.1;
      
      osc.frequency.setValueAtTime(500, now);
      osc.frequency.setValueAtTime(800, now + 0.1);
      osc.frequency.setValueAtTime(1200, now + 0.2);
      
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.linearRampToValueAtTime(0, now + 0.4);
      
      osc.start();
      osc.stop(now + 0.4);
    }
  };

  // --- ENGINE ---
  const startGame = () => {
    const startSnake = [{x: 7, y: 9}, {x: 7, y: 10}, {x: 7, y: 11}];
    setSnake(startSnake);
    snakeRef.current = startSnake;
    
    setScore(0);
    scoreRef.current = 0;
    
    setDirection('UP');
    directionRef.current = 'UP';
    
    setIsLevelUp(false);
    
    spawnFood(startSnake, 0); // Pass 0 as initial score
    setGameState('PLAYING');
    
    if (gameLoopRef.current) clearInterval(gameLoopRef.current);
    gameLoopRef.current = setInterval(gameLoop, SPEED_START);
  };

  const spawnFood = (currentSnake: {x:number, y:number}[], currentScore: number) => {
    let valid = false;
    let newFood = {x: 0, y: 0};
    
    // Determine if walls are active based on score passed in
    const wallsActive = currentScore >= 100 ? MAZE_WALLS : [];

    while (!valid) {
      newFood = {
        x: Math.floor(Math.random() * GRID_SIZE),
        y: Math.floor(Math.random() * GRID_SIZE)
      };

      // Check collision with Snake
      const onSnake = currentSnake.some(s => s.x === newFood.x && s.y === newFood.y);
      // Check collision with Walls (if active)
      const onWall = wallsActive.some(w => w.x === newFood.x && w.y === newFood.y);
      
      if (!onSnake && !onWall) {
        valid = true;
      }
    }
    
    setFood(newFood);
    foodRef.current = newFood;
  };

  const gameLoop = () => {
    const currentSnake = [...snakeRef.current];
    const head = currentSnake[0];
    const newHead = { ...head };
    
    switch (directionRef.current) {
      case 'UP': newHead.y -= 1; break;
      case 'DOWN': newHead.y += 1; break;
      case 'LEFT': newHead.x -= 1; break;
      case 'RIGHT': newHead.x += 1; break;
    }

    // --- COLLISION CHECKS ---
    
    // 1. Grid Boundaries
    if (newHead.x < 0 || newHead.x >= GRID_SIZE || newHead.y < 0 || newHead.y >= GRID_SIZE) {
      playTone('CRASH');
      handleGameOver();
      return;
    }

    // 2. Self Collision
    if (currentSnake.some(s => s.x === newHead.x && s.y === newHead.y)) {
      playTone('CRASH');
      handleGameOver();
      return;
    }

    // 3. Maze Wall Collision (Only if Score >= 100)
    if (scoreRef.current >= 100) {
      if (MAZE_WALLS.some(w => w.x === newHead.x && w.y === newHead.y)) {
        playTone('CRASH');
        handleGameOver();
        return;
      }
    }

    // --- MOVEMENT ---
    
    currentSnake.unshift(newHead);

    // Check Food
    if (newHead.x === foodRef.current.x && newHead.y === foodRef.current.y) {
      // EAT logic
      const newScore = scoreRef.current + 10;
      scoreRef.current = newScore;
      setScore(newScore);

      // Check for Level Up Trigger (exactly 100)
      if (newScore === 100) {
        playTone('LEVEL_UP');
        setIsLevelUp(true);
        setTimeout(() => setIsLevelUp(false), 2000); // flash text for 2s
      } else {
        playTone('EAT');
      }

      spawnFood(currentSnake, newScore);
    } else {
      // Standard Move (remove tail)
      currentSnake.pop(); 
    }

    snakeRef.current = currentSnake;
    setSnake(currentSnake);
  };

  const handleGameOver = () => {
    if (gameLoopRef.current) clearInterval(gameLoopRef.current);
    setGameState('GAME_OVER');
  };

  React.useEffect(() => {
    if (gameState === 'GAME_OVER' && score > highScore) {
      setHighScore(score);
    }
  }, [gameState]);

  // --- CONTROLS ---
  const handleInput = (newDir: 'UP' | 'DOWN' | 'LEFT' | 'RIGHT') => {
    const current = directionRef.current;
    if (newDir === 'UP' && current === 'DOWN') return;
    if (newDir === 'DOWN' && current === 'UP') return;
    if (newDir === 'LEFT' && current === 'RIGHT') return;
    if (newDir === 'RIGHT' && current === 'LEFT') return;
    
    directionRef.current = newDir;
    setDirection(newDir);
  };

  React.useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (gameState !== 'PLAYING') return;
      if (e.key === 'ArrowUp') handleInput('UP');
      if (e.key === 'ArrowDown') handleInput('DOWN');
      if (e.key === 'ArrowLeft') handleInput('LEFT');
      if (e.key === 'ArrowRight') handleInput('RIGHT');
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [gameState]);

  // --- RENDER HELPERS ---
  const gridCells = [];
  const showWalls = score >= 100;

  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      let isSnake = snake.some(s => s.x === x && s.y === y);
      let isHead = snake.length > 0 && snake[0].x === x && snake[0].y === y;
      let isFood = food.x === x && food.y === y;
      let isWall = showWalls && MAZE_WALLS.some(w => w.x === x && w.y === y);
      
      let bg = 'transparent';
      if (isSnake) bg = COLOR_PIXEL;
      if (isWall) bg = COLOR_PIXEL;
      if (isFood) bg = COLOR_PIXEL;

      gridCells.push(
        <div 
          key={`${x}-${y}`} 
          className="w-full h-full border-[0.5px] border-[#8c9e8a]/40"
          style={{ 
            backgroundColor: bg,
            borderRadius: isHead ? '3px' : (isFood ? '50%' : '0'),
            // Different visual for Wall vs Snake
            opacity: isWall ? 0.6 : 1, 
            transform: isFood ? 'scale(0.7)' : 'scale(1)'
          }}
        />
      );
    }
  }

  return (
    <div className="w-full max-w-sm mx-auto aspect-[9/16] bg-slate-800 rounded-[30px] p-5 shadow-2xl flex flex-col items-center justify-between select-none relative border-4 border-slate-700">
      
      {/* BRANDING */}
      <div className="w-full flex justify-center mb-1">
        <span className="text-slate-500 font-bold tracking-widest text-sm font-mono">NOKIA</span>
      </div>

      {/* SCREEN */}
      <div 
        className="w-full aspect-square border-8 border-slate-600 rounded-xl p-4 relative shadow-[inset_0_0_20px_rgba(0,0,0,0.5)]"
        style={{ backgroundColor: COLOR_BG }}
      >
        <div className="w-full h-full grid" style={{ gridTemplateColumns: `repeat(${GRID_SIZE}, 1fr)` }}>
          {gridCells}
        </div>

        {/* Level Up Flash Overlay */}
        {isLevelUp && (
           <div className="absolute inset-0 flex items-center justify-center bg-transparent z-20 pointer-events-none">
             <h2 className="text-3xl font-black animate-pulse bg-[#9eb29a] px-2 border-2 border-[#1f2e1f]" style={{ color: COLOR_PIXEL }}>
               LEVEL 2
             </h2>
           </div>
        )}

        {/* MENU OVERLAYS */}
        {gameState === 'MENU' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#9eb29a]/95 z-30 backdrop-blur-sm">
            <h1 className="text-4xl font-black tracking-tighter mb-2" style={{ color: COLOR_PIXEL }}>SNAKE</h1>
            <p className="text-xs font-bold mb-6 tracking-wider" style={{ color: COLOR_PIXEL }}>HIGH SCORE: {highScore}</p>
            <button 
              onClick={startGame} 
              className="px-6 py-2 border-2 border-[#1f2e1f] font-bold text-lg hover:bg-[#1f2e1f] hover:text-[#9eb29a] transition-colors" 
              style={{ color: COLOR_BG, backgroundColor: COLOR_PIXEL }}
            >
              START
            </button>
          </div>
        )}

        {gameState === 'GAME_OVER' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#9eb29a]/90 z-30">
            <h1 className="text-3xl font-black mb-2" style={{ color: COLOR_PIXEL }}>GAME OVER</h1>
            <p className="text-lg font-bold mb-6" style={{ color: COLOR_PIXEL }}>SCORE: {score}</p>
            <button 
              onClick={startGame} 
              className="px-6 py-2 border-2 border-[#1f2e1f] font-bold text-lg hover:bg-[#1f2e1f] hover:text-[#9eb29a] transition-colors" 
              style={{ color: COLOR_BG, backgroundColor: COLOR_PIXEL }}
            >
              RETRY
            </button>
          </div>
        )}
        
        {/* SCORE HUD */}
        {gameState === 'PLAYING' && (
           <div className="absolute top-1 right-2 text-sm font-bold font-mono" style={{ color: COLOR_PIXEL }}>
             {score.toString().padStart(3, '0')}
           </div>
        )}
      </div>

      {/* CONTROLS */}
      <div className="w-full flex flex-col items-center justify-center gap-2 mt-4">
        <div className="grid grid-cols-3 gap-3">
          <div className="col-start-2">
            <button 
              onMouseDown={() => handleInput('UP')}
              onTouchStart={(e) => { e.preventDefault(); handleInput('UP'); }}
              className="w-14 h-10 bg-slate-300 rounded-t-lg border-b-4 border-slate-400 active:border-b-0 active:translate-y-1 flex items-center justify-center shadow-lg active:bg-slate-400"
            >
              <span className="text-slate-800 text-xs font-bold">▲</span>
            </button>
          </div>
          <div className="col-start-1">
             <button 
              onMouseDown={() => handleInput('LEFT')}
              onTouchStart={(e) => { e.preventDefault(); handleInput('LEFT'); }}
              className="w-14 h-10 bg-slate-300 rounded-l-lg border-b-4 border-slate-400 active:border-b-0 active:translate-y-1 flex items-center justify-center shadow-lg active:bg-slate-400"
            >
              <span className="text-slate-800 text-xs font-bold">◀</span>
            </button>
          </div>
          <div className="col-start-3">
             <button 
              onMouseDown={() => handleInput('RIGHT')}
              onTouchStart={(e) => { e.preventDefault(); handleInput('RIGHT'); }}
              className="w-14 h-10 bg-slate-300 rounded-r-lg border-b-4 border-slate-400 active:border-b-0 active:translate-y-1 flex items-center justify-center shadow-lg active:bg-slate-400"
            >
              <span className="text-slate-800 text-xs font-bold">▶</span>
            </button>
          </div>
          <div className="col-start-2">
             <button 
              onMouseDown={() => handleInput('DOWN')}
              onTouchStart={(e) => { e.preventDefault(); handleInput('DOWN'); }}
              className="w-14 h-10 bg-slate-300 rounded-b-lg border-b-4 border-slate-400 active:border-b-0 active:translate-y-1 flex items-center justify-center shadow-lg active:bg-slate-400"
            >
              <span className="text-slate-800 text-xs font-bold">▼</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};