import React, { useState, useEffect, useRef, useCallback } from 'react';
import { GameCharacter } from './GameCharacter';
import { PlayIcon } from './IconComponents';

interface MiniGameProps {
  message?: string;
  description?: string;
  onGameComplete?: () => void;
  isProcessingComplete?: boolean;
  customCharacterSvg?: string;
}

type ObstacleType = 'mountain' | 'tree' | 'lightning';

interface GameState {
  isJumping: boolean;
  isGameOver: boolean;
  score: number;
  playerY: number; // altezza del giocatore da terra, in px
  obstacles: Array<{ id: number; x: number; type: ObstacleType }>;
  stars: Array<{ id: number; x: number; y: number }>;
  clouds: Array<{ id: number; x: number; y: number; size: number; speed: number }>;
  gameSpeed: number;
  baseSpeed: number;
  speedBoostEndTime: number;
  damageEffectEndTime: number;
  isGameStarted: boolean;
  performanceMode: boolean;
}

// Mondo fisico mutabile: viene aggiornato ad ogni frame e pubblicato in React
// solo per il rendering. Cosi' la fisica non dipende dallo stato React e non
// soffre di closure stantie.
interface World {
  width: number;
  height: number;
  playerX: number;
  playerY: number;
  vy: number;
  onGround: boolean;
  gravity: number;
  jumpVelocity: number;
  speed: number; // unita' logiche (1 unita' = 60 px/s)
  baseSpeed: number;
  boostUntil: number;
  damageUntil: number;
  score: number;
  obstacles: Array<{ id: number; x: number; type: ObstacleType }>;
  stars: Array<{ id: number; x: number; y: number }>;
  clouds: Array<{ id: number; x: number; y: number; size: number; speed: number }>;
  nextObstacleAt: number;
  nextStarAt: number;
  nextCloudAt: number;
  performanceMode: boolean;
  running: boolean;
  over: boolean;
}

// Aspect ratio costante per tutti i dispositivi (2:1)
const ASPECT_RATIO = 2;
const PLAYER_SIZE = 40;
const OBSTACLE_WIDTH = 30;
const OBSTACLE_HEIGHT = 40;
const GROUND_OFFSET = 8; // margine tra il terreno e il bordo inferiore del container
const PX_PER_UNIT = 60; // 1 unita' di velocita' = 60 px/s
const SCORE_PER_SECOND = 60;

// Fisica del salto: da altezza e durata desiderate derivano gravita' e velocita'
// iniziale, cosi' il salto e' un vero arco parabolico e non un "teletrasporto".
const JUMP_HEIGHT_RATIO = 0.28; // 28% dell'altezza del gioco
const JUMP_TIME = 0.82; // secondi per un salto completo (salita + discesa)
const MOBILE_JUMP_TIME = 0.74;

const BASE_SPEED = 6;
const MAX_BASE_SPEED = 9;
const BOOST_SPEED = 8;

// Dimensioni minime assolute per garantire giocabilita'
const MIN_GAME_WIDTH = 320;
const MIN_GAME_HEIGHT = 160;
const MAX_GAME_WIDTH = 900;
const MAX_GAME_HEIGHT = 450;

const OBSTACLE_TYPES: ObstacleType[] = ['mountain', 'tree', 'lightning'];

function randomObstacleType(): ObstacleType {
  return OBSTACLE_TYPES[Math.floor(Math.random() * OBSTACLE_TYPES.length)];
}

function createEmptyWorld(): World {
  return {
    width: MIN_GAME_WIDTH,
    height: MIN_GAME_HEIGHT,
    playerX: 100,
    playerY: 0,
    vy: 0,
    onGround: true,
    gravity: 2000,
    jumpVelocity: 700,
    speed: BASE_SPEED,
    baseSpeed: BASE_SPEED,
    boostUntil: 0,
    damageUntil: 0,
    score: 0,
    obstacles: [],
    stars: [],
    clouds: [],
    nextObstacleAt: 0,
    nextStarAt: 0,
    nextCloudAt: 0,
    performanceMode: false,
    running: false,
    over: false,
  };
}

// Avanza la simulazione di un passo. Funzione pura: nessuna dipendenza da React.
function stepWorld(world: World, dt: number) {
  if (!world.running) return;
  const wall = Date.now();

  if (world.boostUntil && wall >= world.boostUntil) {
    world.boostUntil = 0;
    world.speed = world.baseSpeed;
  }
  if (world.damageUntil && wall >= world.damageUntil) world.damageUntil = 0;

  // Salto con gravita': integrazione semi-implicita (stabile a frame-rate variabile).
  if (!world.onGround) {
    world.vy -= world.gravity * dt;
    world.playerY += world.vy * dt;
    if (world.playerY <= 0) {
      world.playerY = 0;
      world.vy = 0;
      world.onGround = true;
    }
  }

  const pps = world.speed * PX_PER_UNIT;

  // Punteggio e difficolta' progressiva.
  world.score += SCORE_PER_SECOND * dt;
  world.baseSpeed = Math.min(
    BASE_SPEED + Math.floor(world.score / 800) * 0.5,
    MAX_BASE_SPEED,
  );
  if (!world.boostUntil) world.speed = world.baseSpeed;

  // Ostacoli: piu' veloce il gioco, piu' ravvicinati per restare superabili.
  world.obstacles = world.obstacles
    .map((o) => ({ ...o, x: o.x - pps * dt }))
    .filter((o) => o.x > -OBSTACLE_WIDTH);
  if (wall >= world.nextObstacleAt) {
    world.obstacles.push({
      id: wall + Math.random(),
      x: world.width,
      type: randomObstacleType(),
    });
    const gap = (2200 + Math.random() * 800) * (BASE_SPEED / world.baseSpeed);
    world.nextObstacleAt = wall + gap;
  }

  // Stelle: distribuite su un'altezza raggiungibile con un salto.
  world.stars = world.stars
    .map((s) => ({ ...s, x: s.x - pps * dt }))
    .filter((s) => s.x > -50);
  if (wall >= world.nextStarAt) {
    const rate = world.performanceMode ? 0.18 : 0.48;
    world.nextStarAt = wall + (1000 / rate) * (0.6 + Math.random());
    const jumpHeight = world.height * JUMP_HEIGHT_RATIO;
    world.stars.push({
      id: wall + Math.random(),
      x: world.width,
      y: jumpHeight * (0.45 + Math.random() * 0.45),
    });
  }

  // Nuvole decorative di sfondo.
  world.clouds = world.clouds
    .map((c) => ({ ...c, x: c.x - c.speed * PX_PER_UNIT * dt }))
    .filter((c) => c.x > -150);
  if (wall >= world.nextCloudAt) {
    const rate = world.performanceMode ? 0.48 : 0.9;
    const maxClouds = world.performanceMode ? 6 : 12;
    world.nextCloudAt = wall + (1000 / rate) * (0.7 + Math.random());
    if (world.clouds.length < maxClouds)
      world.clouds.push({
        id: wall + Math.random(),
        x: world.width,
        y: Math.random() * (world.height * 0.5) + 15,
        size: Math.random() * 50 + 40,
        speed: Math.random() * 0.8 + 0.3,
      });
  }

  // Collisioni con gli ostacoli: AABB con piccolo margine per essere piu' equi.
  const left = world.playerX + 4;
  const right = world.playerX + PLAYER_SIZE - 4;
  const hit = world.obstacles.find(
    (o) =>
      right > o.x &&
      left < o.x + OBSTACLE_WIDTH &&
      world.playerY < OBSTACLE_HEIGHT - 4,
  );
  if (hit) {
    world.obstacles = world.obstacles.filter((o) => o.id !== hit.id);
    if (hit.type === 'lightning') {
      world.speed = Math.max(world.baseSpeed, BOOST_SPEED);
      world.boostUntil = wall + 6000;
    } else if (hit.type === 'tree') {
      world.baseSpeed = Math.max(1, world.baseSpeed - 1);
      if (!world.boostUntil) world.speed = world.baseSpeed;
      world.score = Math.max(0, world.score - 100);
      world.damageUntil = wall + 500;
    } else {
      world.over = true;
      world.running = false;
      return;
    }
  }

  // Collisioni con le stelle.
  const collected = world.stars.filter(
    (s) =>
      world.playerX + PLAYER_SIZE > s.x &&
      world.playerX < s.x + 20 &&
      world.playerY + PLAYER_SIZE > s.y &&
      world.playerY < s.y + 20,
  );
  if (collected.length) {
    world.score += collected.length * 100;
    const ids = new Set(collected.map((c) => c.id));
    world.stars = world.stars.filter((s) => !ids.has(s.id));
  }
}

function snapshot(world: World): GameState {
  return {
    isJumping: !world.onGround,
    isGameOver: world.over,
    score: Math.round(world.score),
    playerY: world.playerY,
    obstacles: world.obstacles,
    stars: world.stars,
    clouds: world.clouds,
    gameSpeed: world.speed,
    baseSpeed: world.baseSpeed,
    speedBoostEndTime: world.boostUntil,
    damageEffectEndTime: world.damageUntil,
    isGameStarted: true,
    performanceMode: world.performanceMode,
  };
}

export const MiniGame: React.FC<MiniGameProps> = ({
  message,
  description,
  onGameComplete,
  isProcessingComplete = false,
  customCharacterSvg
}) => {
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);

  // Calcola dimensioni ottimali del gioco - VERSIONE COMPLETAMENTE RIPROGETTATA
  const calculateGameDimensions = useCallback(() => {
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const isMobileDevice = viewportWidth <= 768;

    // STEP 1: Determina lo spazio disponibile
    const horizontalPadding = isMobileDevice ? 16 : 32;
    const verticalReservedSpace = isMobileDevice ? 320 : 400; // Spazio per titolo, istruzioni, ads

    const availableWidth = viewportWidth - (horizontalPadding * 2);
    const availableHeight = Math.max(viewportHeight - verticalReservedSpace, MIN_GAME_HEIGHT + 50);

    // STEP 2: Calcola dimensioni basate sulla larghezza mantenendo aspect ratio
    let calculatedWidth = availableWidth;
    let calculatedHeight = calculatedWidth / ASPECT_RATIO;

    // STEP 3: Verifica se l'altezza calcolata supera lo spazio disponibile
    if (calculatedHeight > availableHeight) {
      // Ricalcola basandoti sull'altezza disponibile
      calculatedHeight = availableHeight;
      calculatedWidth = calculatedHeight * ASPECT_RATIO;
    }

    // STEP 4: Applica limiti assoluti (min/max) mantenendo SEMPRE l'aspect ratio
    let finalWidth = calculatedWidth;
    let finalHeight = calculatedHeight;

    // Limita la larghezza
    if (finalWidth < MIN_GAME_WIDTH) {
      finalWidth = MIN_GAME_WIDTH;
      finalHeight = finalWidth / ASPECT_RATIO;
    } else if (finalWidth > MAX_GAME_WIDTH) {
      finalWidth = MAX_GAME_WIDTH;
      finalHeight = finalWidth / ASPECT_RATIO;
    }

    // Verifica che l'altezza risultante sia nei limiti
    if (finalHeight < MIN_GAME_HEIGHT) {
      finalHeight = MIN_GAME_HEIGHT;
      finalWidth = finalHeight * ASPECT_RATIO;
    } else if (finalHeight > MAX_GAME_HEIGHT) {
      finalHeight = MAX_GAME_HEIGHT;
      finalWidth = finalHeight * ASPECT_RATIO;
    }

    // STEP 5: Assicurati che le dimensioni finali non superino lo schermo
    const maxScreenWidth = viewportWidth - (horizontalPadding * 2);
    if (finalWidth > maxScreenWidth) {
      finalWidth = maxScreenWidth;
      finalHeight = finalWidth / ASPECT_RATIO;
    }

    // STEP 6: Arrotonda i valori per evitare subpixel rendering
    const width = Math.floor(finalWidth);
    const height = Math.floor(finalHeight);

    // STEP 7: Verifica finale che l'aspect ratio sia mantenuto (tolleranza 1%)
    const actualRatio = width / height;
    const ratioDiff = Math.abs(actualRatio - ASPECT_RATIO) / ASPECT_RATIO;

    if (ratioDiff > 0.01) {
      // Forza il rispetto dell'aspect ratio privilegiando la larghezza
      return {
        width,
        height: Math.floor(width / ASPECT_RATIO)
      };
    }

    return { width, height };
  }, []);

  const [gameDimensions, setGameDimensions] = useState(() => calculateGameDimensions());

  // Detect mobile device e calcola dimensioni
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth <= 768);
      setGameDimensions(calculateGameDimensions());
    };

    checkMobile();
    window.addEventListener('resize', checkMobile);

    return () => window.removeEventListener('resize', checkMobile);
  }, [calculateGameDimensions]);

  const [gameState, setGameState] = useState<GameState>({
    isJumping: false,
    isGameOver: false,
    score: 0,
    playerY: 0,
    obstacles: [],
    stars: [],
    clouds: [],
    gameSpeed: BASE_SPEED,
    baseSpeed: BASE_SPEED,
    speedBoostEndTime: 0,
    damageEffectEndTime: 0,
    isGameStarted: false,
    performanceMode: false
  });

  // Mondo fisico mutabile + flag per la modalita' performance.
  const worldRef = useRef<World>(createEmptyWorld());
  const performanceModeRef = useRef(false);

  // Rilevamento automatico modalita' performance
  useEffect(() => {
    const isLowEnd =
      navigator.hardwareConcurrency < 5 ||
      /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
      window.innerWidth <= 768;
    performanceModeRef.current = isLowEnd;
    setGameState(prev => ({ ...prev, performanceMode: isLowEnd }));
  }, []);

  const [showCompletionModal, setShowCompletionModal] = useState(false);
  const [showStudioButton, setShowStudioButton] = useState(false);
  const [hasShownCompletionModal, setHasShownCompletionModal] = useState(false);
  const gameContainerRef = useRef<HTMLDivElement>(null);

  // Funzione per iniziare il gioco
  const startGame = useCallback(() => {
    const { width, height } = gameDimensions;
    const jumpHeight = height * JUMP_HEIGHT_RATIO;
    const jumpTime = isMobile ? MOBILE_JUMP_TIME : JUMP_TIME;
    const wall = Date.now();

    const world = createEmptyWorld();
    world.width = width;
    world.height = height;
    world.playerX = isMobile ? 60 : 100;
    world.gravity = (2 * jumpHeight) / (jumpTime * jumpTime);
    world.jumpVelocity = (2 * jumpHeight) / jumpTime;
    world.performanceMode = performanceModeRef.current;
    world.running = true;
    world.nextObstacleAt = wall + 1400;
    world.nextStarAt = wall + 1600;
    world.nextCloudAt = wall;

    // Nuvole iniziali
    for (let i = 0; i < 4; i++) {
      world.clouds.push({
        id: wall + i + Math.random(),
        x: width + i * 200 + Math.random() * 100,
        y: Math.random() * (height * 0.5) + 15,
        size: Math.random() * 50 + 40,
        speed: Math.random() * 0.8 + 0.3
      });
    }

    worldRef.current = world;
    setGameState(prev => ({
      ...prev,
      isGameStarted: true,
      isGameOver: false,
      isJumping: false,
      score: 0,
      playerY: 0,
      obstacles: [],
      stars: [],
      clouds: world.clouds,
      gameSpeed: BASE_SPEED,
      baseSpeed: BASE_SPEED,
      speedBoostEndTime: 0,
      damageEffectEndTime: 0
    }));
  }, [gameDimensions, isMobile]);

  // Gestione del salto (impulso: la fisica del volo la gestisce il loop)
  const jump = useCallback(() => {
    const world = worldRef.current;
    if (!world.running || world.over || !world.onGround) return;
    world.vy = world.jumpVelocity;
    world.onGround = false;
    setGameState(prev => (prev.isJumping ? prev : { ...prev, isJumping: true }));
  }, []);

  // Controlli da tastiera: ascoltatore limitato alla finestra e rimosso pulito.
  useEffect(() => {
    const handleKeyPress = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp') {
        e.preventDefault();
        jump();
      }
    };
    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, [jump]);

  // Tocchi/click limitati all'area di gioco (niente ascoltatori globali sul documento).
  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest('button')) return;
    jump();
  }, [jump]);

  // Reset del gioco
  const resetGame = useCallback(() => {
    worldRef.current = createEmptyWorld();
    setGameState(prev => ({
      ...prev,
      isJumping: false,
      isGameOver: false,
      score: 0,
      playerY: 0,
      obstacles: [],
      stars: [],
      clouds: [],
      gameSpeed: BASE_SPEED,
      baseSpeed: BASE_SPEED,
      speedBoostEndTime: 0,
      damageEffectEndTime: 0,
      isGameStarted: false
    }));
  }, []);

  // Loop principale: un solo requestAnimationFrame stabile con delta-time reale.
  useEffect(() => {
    if (!gameState.isGameStarted || showCompletionModal) return;

    let raf = 0;
    let last = performance.now();
    let frame = 0;

    const tick = (time: number) => {
      const world = worldRef.current;
      // Clamp del delta per evitare "salti" enormi dopo una pausa o un tab in background.
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;

      stepWorld(world, dt);
      frame++;

      const shouldPublish = !world.performanceMode || frame % 3 === 0 || !world.running;
      if (shouldPublish) setGameState(snapshot(world));

      if (world.running) raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [gameState.isGameStarted, showCompletionModal]);

  // Mostra modale quando il processing è completo (solo la prima volta)
  useEffect(() => {
    if (isProcessingComplete && !showCompletionModal && !hasShownCompletionModal) {
      setShowCompletionModal(true);
      setHasShownCompletionModal(true);
    }
  }, [isProcessingComplete, showCompletionModal, hasShownCompletionModal]);

  const getObstacleIcon = (type: string) => {
    switch (type) {
      case 'mountain': return <span className="text-3xl">⛰️</span>;
      case 'tree': return <span className="text-2xl">🌲</span>;
      case 'lightning': return <span className="text-2xl">⚡</span>;
      default: return <span className="text-3xl">⛰️</span>;
    }
  };

  return (
    <div className={`flex flex-col items-center justify-start min-h-screen w-full bg-gradient-to-b from-sky-200 to-green-200 overflow-y-auto ${
      isMobile ? 'p-2 pt-4' : 'p-8 pt-8'
    }`}>
      {/* Titolo principale */}
       <div className={`text-center w-full ${isMobile ? 'mb-3' : 'mb-4'}`}>
         <h2 className={`font-bold text-slate-800 ${isMobile ? 'text-2xl mb-2' : 'text-4xl mb-3'}`}>
           {message || "Sto leggendo le pagine"}
         </h2>
         <p className={`text-slate-600 ${isMobile ? 'text-sm' : 'text-lg'}`}>
           {description || "Mentre aspetti, divertiti con questo mini-gioco!"}
         </p>
       </div>

      {/* Area di gioco - Container con dimensioni fisse */}
      <div
        ref={gameContainerRef}
        className={`relative bg-gradient-to-b from-sky-100 to-green-100 border-2 rounded-lg overflow-hidden cursor-pointer mx-auto transition-all duration-200 flex-shrink-0 ${
          gameState.damageEffectEndTime > 0 ? 'border-red-500 shadow-red-500/50 shadow-lg' :
          gameState.speedBoostEndTime > Date.now() ? 'border-yellow-400 shadow-yellow-400/50 shadow-lg' :
          'border-slate-300'
        }`}
        style={{
          width: `${gameDimensions.width}px`,
          height: `${gameDimensions.height}px`,
          minWidth: `${MIN_GAME_WIDTH}px`,
          minHeight: `${MIN_GAME_HEIGHT}px`,
          maxWidth: `${MAX_GAME_WIDTH}px`,
          maxHeight: `${MAX_GAME_HEIGHT}px`,
          aspectRatio: `${ASPECT_RATIO} / 1`
        }}
        onPointerDown={gameState.isGameStarted ? handlePointerDown : undefined}
      >
        {/* Punteggio e velocità all'interno del gioco in alto */}
        {gameState.isGameStarted && (
          <div className={`absolute top-2 left-2 right-2 z-10 flex justify-between items-center ${
            isMobile ? 'text-xs' : 'text-sm'
          }`}>
            <div className="bg-white bg-opacity-90 rounded px-2 py-1 font-semibold text-blue-600">
              {isMobile ? 'Punti:' : 'Punteggio:'} {gameState.score}
            </div>
            <div className={`bg-white bg-opacity-90 rounded px-2 py-1 font-semibold ${
              gameState.speedBoostEndTime > Date.now() ? 'text-yellow-500 animate-pulse' :
              gameState.damageEffectEndTime > 0 ? 'text-red-500' :
              'text-purple-600'
            }`}>
              {isMobile ? 'Vel:' : 'Velocità:'} {gameState.gameSpeed.toFixed(1)}x
              {gameState.speedBoostEndTime > Date.now() && ' ⚡'}
              {gameState.damageEffectEndTime > 0 && ' 💥'}
            </div>
          </div>
        )}

        {/* Schermata di avvio del gioco - primo frame */}
        {!gameState.isGameStarted && (
          <div className="absolute inset-0 bg-gradient-to-b from-sky-100 to-green-100">
            {/* Terreno */}
            <div className="absolute bottom-0 w-full h-8 bg-green-400 border-t-2 border-green-500"></div>

            {/* Personaggio in posizione iniziale */}
            <div
              className="absolute"
              style={{
                left: isMobile ? '60px' : '100px',
                bottom: `${GROUND_OFFSET}px`
              }}
            >
              <GameCharacter
                isJumping={false}
                customSvg={customCharacterSvg}
                size={PLAYER_SIZE}
              />
            </div>

            {/* Alcune nuvole statiche */}
            <div className="absolute top-4 left-10 w-12 h-6 bg-white rounded-full opacity-70"></div>
            <div className="absolute top-8 right-20 w-16 h-8 bg-white rounded-full opacity-50"></div>
            <div className="absolute top-6 left-1/2 w-10 h-5 bg-white rounded-full opacity-60"></div>

            {/* Alcune stelle nel cielo */}
            <div className="absolute top-12 left-32 text-yellow-400 text-lg">⭐</div>
            <div className="absolute top-20 right-40 text-yellow-400 text-lg">⭐</div>
            <div className="absolute top-16 left-2/3 text-yellow-400 text-lg">⭐</div>

            {/* Pulsante centrale */}
            <div className="absolute inset-0 flex items-center justify-center">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  startGame();
                }}
                className={`flex items-center gap-2 px-6 py-3 bg-green-500 text-white rounded-full hover:bg-green-600 transition-all transform hover:scale-105 shadow-lg ${
                  isMobile ? 'text-sm px-4 py-2' : 'text-lg px-8 py-4'
                }`}
              >
                <PlayIcon className={isMobile ? 'w-4 h-4' : 'w-6 h-6'} />
                {isMobile ? 'Gioca' : 'Gioca'}
              </button>
            </div>
          </div>
        )}

        {/* Bottone per andare allo studio - visibile solo dopo aver cliccato "Continua a giocare" */}
        {showStudioButton && (
          <div className={`absolute top-2 right-2 z-10 ${isMobile ? 'top-1 right-1' : 'top-4 right-4'}`}>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onGameComplete?.();
              }}
              className={`flex items-center gap-1 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors shadow-lg ${
                isMobile ? 'text-sm px-4 py-3' : 'text-sm px-4 py-2'
              }`}
            >
              <span className={isMobile ? 'text-base' : 'text-sm'}>📚</span>
              {isMobile ? 'Studio' : 'Vai allo Studio'}
            </button>
          </div>
        )}
        {/* Le nuvole di sfondo sono ora gestite dinamicamente nel gameState.clouds */}

        {/* Terreno */}
        {gameState.isGameStarted && (
          <div className="absolute bottom-0 w-full h-8 bg-green-400 border-t-2 border-green-500"></div>
        )}

        {/* Personaggio */}
        {gameState.isGameStarted && (
          <div
            className="absolute will-change-[bottom]"
            style={{
              left: isMobile ? '60px' : '100px',
              bottom: `${GROUND_OFFSET + gameState.playerY}px`
            }}
          >
            <GameCharacter
              isJumping={gameState.isJumping}
              customSvg={customCharacterSvg}
              size={PLAYER_SIZE}
            />
          </div>
        )}

        {/* Ostacoli */}
        {gameState.isGameStarted && gameState.obstacles.map(obstacle => (
          <div
            key={obstacle.id}
            className="absolute flex items-center justify-center"
            style={{
              left: `${obstacle.x}px`,
              bottom: `${GROUND_OFFSET}px`,
              width: `${OBSTACLE_WIDTH}px`,
              height: `${OBSTACLE_HEIGHT}px`
            }}
          >
            {getObstacleIcon(obstacle.type)}
          </div>
        ))}

        {/* Nuvole (migliorate per visibilità) */}
          {gameState.clouds
            .filter((_, index) => !gameState.performanceMode || index % 3 !== 2)
            .map(cloud => (
            <div
              key={cloud.id}
              className={`absolute flex items-center justify-center ${
                gameState.performanceMode ? 'opacity-60' : 'opacity-80'
              }`}
              style={{
                left: `${cloud.x}px`,
                top: `${cloud.y}px`,
                width: `${cloud.size}px`,
                height: `${cloud.size * 0.6}px`
              }}
            >
              <span className="text-white text-3xl">☁️</span>
            </div>
          ))}

         {/* Stelle */}
          {gameState.isGameStarted && gameState.stars.map(star => (
            <div
              key={star.id}
              className="absolute flex items-center justify-center"
              style={{
                left: `${star.x}px`,
                bottom: `${GROUND_OFFSET + star.y}px`,
                width: '20px',
                height: '20px'
              }}
            >
              <span className={`text-yellow-400 text-lg ${
                gameState.performanceMode ? '' : 'animate-pulse'
              }`}>⭐</span>
            </div>
          ))}

        {/* Effetto danno - sovrapposizione rossa */}
        {gameState.damageEffectEndTime > 0 && (
          <div className="absolute inset-0 bg-red-500 bg-opacity-30 animate-pulse pointer-events-none" />
        )}

        {/* Effetto boost velocità - sovrapposizione gialla */}
        {gameState.speedBoostEndTime > Date.now() && (
          <div className="absolute inset-0 bg-yellow-300 bg-opacity-20 animate-pulse pointer-events-none" />
        )}

        {/* Game Over overlay */}
        {gameState.isGameOver && (
          <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center">
            <div className={`bg-white rounded-lg text-center space-y-4 ${
              isMobile ? 'p-4 mx-2' : 'p-6'
            }`}>
              <h3 className={`font-bold text-red-600 ${
                isMobile ? 'text-lg' : 'text-xl'
              }`}>Game Over!</h3>
              <p className={`text-gray-600 ${
                isMobile ? 'text-sm' : 'text-base'
              }`}>Punteggio finale: {gameState.score}</p>
              <button
                onClick={resetGame}
                className={`bg-blue-500 text-white rounded hover:bg-blue-600 transition-colors ${
                  isMobile ? 'px-3 py-2 text-sm w-full' : 'px-4 py-2'
                }`}
              >
                Riprova
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Istruzioni sotto il gioco */}
      <div className={`text-center text-slate-500 px-2 w-full ${
        isMobile ? 'text-xs space-y-1 mt-3' : 'text-sm space-y-2 mt-4'
      }`}>
        <p className="font-medium">🎮 {isMobile ? 'Tocca per saltare' : 'Premi SPAZIO, freccia SU o tocca per saltare'}</p>
        <div className={`flex ${isMobile ? 'justify-center gap-2 text-xs' : 'justify-center gap-4'} text-xs`}>
          <span><span className="font-semibold">⚡</span> Boost</span>
          <span><span className="font-semibold">🌲</span> -100pt</span>
          <span><span className="font-semibold">⛰️</span> Game Over</span>
        </div>
      </div>

      {/* Spazi Pubblicitari Integrati */}
      <div className={`space-y-3 w-full max-w-4xl ${isMobile ? 'mt-4 px-2' : 'mt-6'}`}>
        {/* Banner Spio Kids - Sponsor */}
        <div className={`relative overflow-hidden rounded-lg bg-gradient-to-r from-pink-500 via-purple-500 to-indigo-500 p-0.5 ${isMobile ? 'w-full' : ''}`}>
          <div className={`bg-white rounded-md text-center relative flex items-center justify-center ${
            isMobile ? 'p-3 min-h-[70px]' : 'p-4 min-h-[90px]'
          }`}>
            <div className="absolute top-1 right-2 text-xs text-gray-400">Sponsor</div>
            <div className="flex items-center justify-center space-x-3">
              <div className={`${isMobile ? 'text-2xl' : 'text-3xl'}`}>👶</div>
              <div className="text-center">
                <div className={`font-bold text-gray-800 ${
                  isMobile ? 'text-sm' : 'text-lg'
                }`}>Spio Kids</div>
                <div className={`text-gray-600 ${
                  isMobile ? 'text-xs' : 'text-sm'
                }`}>Abbigliamento bambini</div>
                <div className={`text-purple-600 font-semibold ${
                  isMobile ? 'text-xs' : 'text-sm'
                }`}>www.spio.it</div>
              </div>
              <div className={`${isMobile ? 'text-2xl' : 'text-3xl'}`}>✨</div>
            </div>
          </div>
        </div>

        {/* Ringraziamenti Speciali - Scuola Massimo Troisi */}
        <div className={`relative overflow-hidden rounded-lg bg-gradient-to-r from-blue-500 via-cyan-500 to-teal-500 p-0.5 ${isMobile ? 'w-full' : ''}`}>
          <div className={`bg-white rounded-md text-center relative ${
            isMobile ? 'p-2' : 'p-3'
          }`}>
            <div className="absolute top-0.5 right-1 text-xs text-gray-400">🙏</div>
            <div className="flex items-center justify-center space-x-2">
              <div className={isMobile ? 'text-base' : 'text-xl'}>🏫</div>
              <div>
                <div className={`font-semibold text-blue-800 ${
                  isMobile ? 'text-sm' : 'text-base'
                }`}>Scuola Massimo Troisi</div>
                <div className={`text-blue-600 ${
                  isMobile ? 'text-xs' : 'text-xs'
                }`}>Napoli - Grazie per l'ispirazione! 📚</div>
              </div>
              <div className={isMobile ? 'text-base' : 'text-xl'}>✨</div>
            </div>
          </div>
        </div>
      </div>

      {/* Modale di completamento */}
      {showCompletionModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className={`bg-white rounded-lg text-center space-y-4 max-w-md w-full ${
            isMobile ? 'p-4 space-y-3' : 'p-8 space-y-6'
          }`}>
            <div className={isMobile ? 'text-4xl mb-2' : 'text-6xl mb-4'}>🎉</div>
            <h3 className={`font-bold text-green-600 ${
              isMobile ? 'text-lg' : 'text-2xl'
            }`}>Elaborazione Completata!</h3>
            <p className={`text-gray-600 ${
              isMobile ? 'text-sm' : 'text-base'
            }`}>Il tuo materiale di studio è pronto.</p>
            <p className="text-xs text-gray-500">Punteggio finale: {gameState.score}</p>
            <div className={`flex gap-2 justify-center ${
              isMobile ? 'flex-col' : 'flex-row gap-3'
            }`}>
              <button
                onClick={() => {
                  setShowCompletionModal(false);
                  setShowStudioButton(true);
                }}
                className={`flex items-center justify-center gap-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors ${
                  isMobile ? 'px-4 py-3 text-sm w-full' : 'px-6 py-2'
                }`}
              >
                <span className="text-lg">▶️</span>
                Continua a Giocare
              </button>
              <button
                onClick={() => {
                  setShowCompletionModal(false);
                  onGameComplete?.();
                }}
                className={`flex items-center justify-center gap-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors ${
                  isMobile ? 'px-4 py-3 text-sm w-full' : 'px-6 py-2'
                }`}
              >
                <span className="text-lg">📚</span>
                Inizia lo Studio
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
