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

interface GameState {
  isJumping: boolean;
  isGameOver: boolean;
  score: number;
  obstacles: Array<{ id: number; x: number; type: 'mountain' | 'tree' | 'lightning' }>;
  stars: Array<{ id: number; x: number; y: number }>;
  clouds: Array<{ id: number; x: number; y: number; size: number; speed: number }>;
  gameSpeed: number;
  baseSpeed: number;
  speedBoostEndTime: number;
  damageEffectEndTime: number;
  isGameStarted: boolean;
  performanceMode: boolean;
}

const GAME_WIDTH = 800;
const GAME_HEIGHT = 400;
const MOBILE_GAME_WIDTH = 350;
const MOBILE_GAME_HEIGHT = 220;
const PLAYER_SIZE = 40;
const OBSTACLE_WIDTH = 30;
const JUMP_HEIGHT = 100;
const JUMP_DURATION = 1000;
const MOBILE_JUMP_DURATION = 900;

export const MiniGame: React.FC<MiniGameProps> = ({ 
  message, 
  description, 
  onGameComplete,
  isProcessingComplete = false,
  customCharacterSvg
}) => {
  const [isMobile, setIsMobile] = useState(false);
  
  // Detect mobile device
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth <= 768);
    };
    
    checkMobile();
    window.addEventListener('resize', checkMobile);
    
    return () => window.removeEventListener('resize', checkMobile);
  }, []);
  const [gameState, setGameState] = useState<GameState>({
    isJumping: false,
    isGameOver: false,
    score: 0,
    obstacles: [],
    stars: [],
    clouds: [],
    gameSpeed: 6,
    baseSpeed: 6,
    speedBoostEndTime: 0,
    damageEffectEndTime: 0,
    isGameStarted: false,
    performanceMode: false
  });

  // Rilevamento automatico modalità performance
  useEffect(() => {
    const detectPerformanceMode = () => {
      const isLowEnd = navigator.hardwareConcurrency < 5 || 
                      /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
                      window.innerWidth <= 768;
      setGameState(prev => ({ ...prev, performanceMode: isLowEnd }));
    };
    
    detectPerformanceMode();
  }, []);
  
  const [showCompletionModal, setShowCompletionModal] = useState(false);
  const [showStudioButton, setShowStudioButton] = useState(false);
  const [hasShownCompletionModal, setHasShownCompletionModal] = useState(false);
  const gameLoopRef = useRef<number>();
  const lastObstacleRef = useRef<number>(0);
  const lastFrameTimeRef = useRef<number>(0);
  const frameCountRef = useRef<number>(0);
  const playerRef = useRef<HTMLDivElement>(null);
  const gameContainerRef = useRef<HTMLDivElement>(null);

  // Funzione per iniziare il gioco
  const startGame = useCallback(() => {
    const now = Date.now();
    const gameWidth = isMobile ? (gameContainerRef.current?.offsetWidth || MOBILE_GAME_WIDTH) : GAME_WIDTH;
    const gameHeight = isMobile ? MOBILE_GAME_HEIGHT : GAME_HEIGHT;
    
    // Genera ostacoli iniziali
    const initialObstacles = [];
    const obstacleTypes: Array<'mountain' | 'tree' | 'lightning'> = ['mountain', 'tree', 'lightning'];
    for (let i = 0; i < 3; i++) {
      initialObstacles.push({
        id: now + i,
        x: gameWidth + (i * 300) + 200, // Distribuiti a distanze regolari
        type: obstacleTypes[Math.floor(Math.random() * obstacleTypes.length)]
      });
    }
    
    // Genera nuvole iniziali
    const initialClouds = [];
    for (let i = 0; i < 4; i++) {
      initialClouds.push({
        id: now + i + 100,
        x: gameWidth + (i * 200) + Math.random() * 100,
        y: Math.random() * (gameHeight * 0.5) + 15,
        size: Math.random() * 50 + 40,
        speed: Math.random() * 0.8 + 0.3
      });
    }
    
    setGameState(prev => ({ 
      ...prev, 
      isGameStarted: true,
      obstacles: initialObstacles,
      clouds: initialClouds
    }));
    
    lastObstacleRef.current = now;
  }, [isMobile]);



  // Gestione del salto
  const jump = useCallback(() => {
    if (!gameState.isJumping && !gameState.isGameOver && gameState.isGameStarted) {
      setGameState(prev => ({ ...prev, isJumping: true }));
      const jumpDuration = isMobile ? MOBILE_JUMP_DURATION : JUMP_DURATION;
      setTimeout(() => {
        setGameState(prev => ({ ...prev, isJumping: false }));
      }, jumpDuration);
    }
  }, [gameState.isJumping, gameState.isGameOver, gameState.isGameStarted, isMobile]);

  // Controlli da tastiera e touch
  useEffect(() => {
    const handleKeyPress = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp') {
        e.preventDefault();
        jump();
      }
    };

    const handleClick = () => jump();
    const handleTouch = (e: TouchEvent) => {
      // Solo previeni il default se il touch è sull'area di gioco, non sui pulsanti
      const target = e.target as HTMLElement;
      if (target && !target.closest('button') && !target.closest('.modal')) {
        e.preventDefault();
        jump();
      }
    };

    document.addEventListener('keydown', handleKeyPress);
    document.addEventListener('click', handleClick);
    document.addEventListener('touchstart', handleTouch, { passive: false });

    return () => {
      document.removeEventListener('keydown', handleKeyPress);
      document.removeEventListener('click', handleClick);
      document.removeEventListener('touchstart', handleTouch);
    };
  }, [jump]);

  // Reset del gioco
  const resetGame = useCallback(() => {
    setGameState(prev => ({
      isJumping: false,
      isGameOver: false,
      score: 0,
      obstacles: [],
      stars: [],
      clouds: [],
      gameSpeed: 6,
      baseSpeed: 6,
      speedBoostEndTime: 0,
      damageEffectEndTime: 0,
      isGameStarted: false,
      performanceMode: prev.performanceMode
    }));
    lastObstacleRef.current = 0;
  }, []);

  // Controllo collisioni ottimizzato
  const checkCollisions = useCallback(() => {
    const playerX = isMobile ? 60 : 100;
    const gameHeight = isMobile ? MOBILE_GAME_HEIGHT : GAME_HEIGHT;
    const jumpHeight = isMobile ? JUMP_HEIGHT * 0.8 : JUMP_HEIGHT;
    const playerY = gameState.isJumping ? gameHeight - PLAYER_SIZE - jumpHeight : gameHeight - PLAYER_SIZE;
    
    // Ottimizzazione: controlla solo ostacoli vicini al giocatore
    const nearObstacles = gameState.obstacles.filter(obstacle => 
      obstacle.x > playerX - 100 && obstacle.x < playerX + 100
    );
    
    return nearObstacles.find(obstacle => {
      const obstacleLeft = obstacle.x;
      const obstacleRight = obstacle.x + OBSTACLE_WIDTH;
      const obstacleTop = gameHeight - 40;
      
      // Collisione più precisa: il giocatore deve essere effettivamente a terra
      const isPlayerOnGround = !gameState.isJumping || playerY + PLAYER_SIZE > obstacleTop;
      
      return (
        playerX + 5 < obstacleRight &&
        playerX + PLAYER_SIZE - 5 > obstacleLeft &&
        isPlayerOnGround
      );
    });
  }, [gameState.obstacles, gameState.isJumping, isMobile]);

  // Loop principale del gioco
  useEffect(() => {
    if (gameState.isGameOver || showCompletionModal || !gameState.isGameStarted) return;

    const gameLoop = () => {
      const now = Date.now();
      
      // Throttling per dispositivi più lenti
      if (gameState.performanceMode) {
        const deltaTime = now - lastFrameTimeRef.current;
        if (deltaTime < 50) { // Limita a ~20 FPS in modalità performance per maggiore stabilità
          gameLoopRef.current = requestAnimationFrame(gameLoop);
          return;
        }
        lastFrameTimeRef.current = now;
      }
      
      frameCountRef.current++;
      
      setGameState(prev => {
        let newState = { ...prev };

        // Gestisci effetti temporanei
        if (now > prev.speedBoostEndTime && prev.gameSpeed === 8) {
          newState.gameSpeed = prev.baseSpeed;
        }
        if (now > prev.damageEffectEndTime) {
          newState.damageEffectEndTime = 0;
        }

        const newObstacles = prev.obstacles
          .map(obstacle => ({ ...obstacle, x: obstacle.x - newState.gameSpeed }))
          .filter(obstacle => obstacle.x > -OBSTACLE_WIDTH);

        // Aggiungi nuovi ostacoli (frequenza aumentata)
        if (now - lastObstacleRef.current > 2200 + Math.random() * 800) {
          const obstacleTypes: Array<'mountain' | 'tree' | 'lightning'> = ['mountain', 'tree', 'lightning'];
          const gameWidth = isMobile ? (gameContainerRef.current?.offsetWidth || MOBILE_GAME_WIDTH) : GAME_WIDTH;
          newObstacles.push({
            id: now,
            x: gameWidth,
            type: obstacleTypes[Math.floor(Math.random() * obstacleTypes.length)]
          });
          lastObstacleRef.current = now;
        }

        // Genera stelle nel cielo (ridotta frequenza in modalità performance)
         const newStars = prev.stars
           .map(star => ({ ...star, x: star.x - newState.gameSpeed }))
           .filter(star => star.x > -50);
 
         const starProbability = prev.performanceMode ? 0.003 : 0.008;
         if (Math.random() < starProbability) {
           const gameHeight = isMobile ? MOBILE_GAME_HEIGHT : GAME_HEIGHT;
           const jumpHeight = isMobile ? JUMP_HEIGHT * 0.8 : JUMP_HEIGHT;
           // Stelle posizionate in una zona raggiungibile con un salto
           // Da metà altezza del salto fino a poco sopra l'altezza massima del salto
           const minY = gameHeight - jumpHeight - 60; // Un po' sotto l'altezza massima del salto
           const maxY = gameHeight - jumpHeight + 40; // Un po' sopra l'altezza massima del salto
           newStars.push({
             id: now + Math.random(),
             x: isMobile ? (gameContainerRef.current?.offsetWidth || MOBILE_GAME_WIDTH) : GAME_WIDTH,
             y: Math.random() * (maxY - minY) + minY
           });
         }
 
         newState.stars = newStars;

         // Genera e muovi nuvole (migliorate per visibilità)
         const newClouds = prev.clouds
           .map(cloud => ({ ...cloud, x: cloud.x - cloud.speed }))
           .filter(cloud => cloud.x > -150);

         const cloudProbability = prev.performanceMode ? 0.008 : 0.015;
         const maxClouds = prev.performanceMode ? 6 : 12;
         if (Math.random() < cloudProbability && newClouds.length < maxClouds) {
           const gameHeight = isMobile ? MOBILE_GAME_HEIGHT : GAME_HEIGHT;
           newClouds.push({
             id: now + Math.random(),
             x: isMobile ? (gameContainerRef.current?.offsetWidth || MOBILE_GAME_WIDTH) : GAME_WIDTH,
             y: Math.random() * (gameHeight * 0.5) + 15,
             size: Math.random() * 50 + 40,
             speed: Math.random() * 0.8 + 0.3
           });
         }

         newState.clouds = newClouds;

        // Incrementa punteggio e velocità base
        const newScore = prev.score + 1;
        const newBaseSpeed = Math.min(6 + Math.floor(newScore / 800) * 0.5, 9);
        if (newState.gameSpeed !== 8) { // Solo se non c'è boost attivo
          newState.gameSpeed = newBaseSpeed;
        }
        newState.baseSpeed = newBaseSpeed;

        return {
          ...newState,
          obstacles: newObstacles,
          score: newScore
        };
      });

      // Controlla collisioni
      const collidedObstacle = checkCollisions();
      if (collidedObstacle) {
        setGameState(prev => {
          const now = Date.now();
          let newState = { ...prev };
          
          // Rimuovi l'ostacolo colpito
          newState.obstacles = prev.obstacles.filter(obs => obs.id !== collidedObstacle.id);
          
          switch (collidedObstacle.type) {
            case 'lightning':
              // Boost velocità a x8 per 6 secondi
              newState.gameSpeed = 8;
              newState.speedBoostEndTime = now + 6000;
              break;
            case 'tree':
              // Diminuisce velocità di 1x e perde 100 punti
              newState.baseSpeed = Math.max(1, prev.baseSpeed - 1);
              newState.gameSpeed = Math.max(1, prev.gameSpeed - 1);
              newState.score = Math.max(0, prev.score - 100);
              newState.damageEffectEndTime = now + 500; // Effetto rosso per 0.5 secondi
              break;
            case 'mountain':
              // Game over
              newState.isGameOver = true;
              break;
          }
          
          return newState;
        });
        
        if (collidedObstacle.type === 'mountain') {
          return;
        }
      }

      // Controllo collisioni con stelle ottimizzato
      if (frameCountRef.current % (gameState.performanceMode ? 3 : 1) === 0) {
        setGameState(prev => {
          const playerX = isMobile ? 60 : 100;
          const gameHeight = isMobile ? MOBILE_GAME_HEIGHT : GAME_HEIGHT;
          const jumpHeight = isMobile ? JUMP_HEIGHT * 0.8 : JUMP_HEIGHT;
          const playerY = prev.isJumping ? gameHeight - PLAYER_SIZE - jumpHeight : gameHeight - PLAYER_SIZE;
          
          // Ottimizzazione: controlla solo stelle vicine
          const nearStars = prev.stars.filter(star => 
            star.x > playerX - 50 && star.x < playerX + 100
          );
          
          const starCollisions = nearStars.filter(star => {
            return playerX < star.x + 20 &&
                   playerX + PLAYER_SIZE > star.x &&
                   playerY < star.y + 20 &&
                   playerY + PLAYER_SIZE > star.y;
          });

          if (starCollisions.length > 0) {
            return {
              ...prev,
              score: prev.score + starCollisions.length * 100,
              stars: prev.stars.filter(star => 
                !starCollisions.some(collectedStar => collectedStar.id === star.id)
              )
            };
          }
          
          return prev;
        });
      }

      gameLoopRef.current = requestAnimationFrame(gameLoop);
    };

    gameLoopRef.current = requestAnimationFrame(gameLoop);

    return () => {
      if (gameLoopRef.current) {
        cancelAnimationFrame(gameLoopRef.current);
      }
    };
  }, [gameState.isGameOver, showCompletionModal, checkCollisions]);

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
    <div className={`flex flex-col items-center justify-center space-y-6 w-full h-full bg-gradient-to-b from-sky-200 to-green-200 ${
      isMobile ? 'p-0' : 'p-8'
    }`}>
      {/* Titolo principale - ancora più grande */}
       <div className={`text-center ${isMobile ? 'mb-1' : 'mb-3'}`}>
         <h2 className={`font-bold text-slate-800 ${isMobile ? 'text-3xl mb-1' : 'text-5xl mb-2'}`}>
           {message || "Sto leggendo le pagine"}
         </h2>
         <p className={`text-slate-600 ${isMobile ? 'text-base mb-1' : 'text-xl mb-2'}`}>
           {description || "Mentre aspetti, divertiti con questo mini-gioco!"}
         </p>
       </div>

      {/* Area di gioco */}
      <div 
        ref={gameContainerRef}
        className={`relative bg-gradient-to-b from-sky-100 to-green-100 border-2 rounded-lg overflow-hidden cursor-pointer mx-auto transition-all duration-200 ${
          gameState.damageEffectEndTime > 0 ? 'border-red-500 shadow-red-500/50 shadow-lg' : 
          gameState.speedBoostEndTime > Date.now() ? 'border-yellow-400 shadow-yellow-400/50 shadow-lg' : 
          'border-slate-300'
        }`}
        style={{ 
          width: isMobile ? '100%' : GAME_WIDTH, 
          height: isMobile ? MOBILE_GAME_HEIGHT : GAME_HEIGHT,
          maxWidth: isMobile ? 'calc(100vw - 32px)' : '100%'
        }}
        onClick={gameState.isGameStarted ? jump : undefined}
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
                bottom: '8px'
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
            ref={playerRef}
            className="absolute"
            style={{
              left: isMobile ? '60px' : '100px',
              bottom: gameState.isJumping ? `${8 + (isMobile ? JUMP_HEIGHT * 0.8 : JUMP_HEIGHT)}px` : '8px',
              transition: isMobile ? 
                (gameState.isJumping ? 'bottom 0.2s ease-out' : 'bottom 0.2s ease-in') :
                (gameState.isJumping ? 'bottom 0.25s ease-out' : 'bottom 0.25s ease-in')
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
              bottom: '8px',
              width: `${OBSTACLE_WIDTH}px`,
              height: '40px'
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
                top: `${star.y}px`,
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

      {/* Istruzioni compatte sotto il gioco - spazio ridotto */}
      <div className={`text-center text-slate-500 px-2 ${
        isMobile ? 'text-xs space-y-0.5 mt-0.5' : 'text-sm space-y-1 mt-1'
      }`}>
        <p className="font-medium">🎮 {isMobile ? 'Tocca per saltare' : 'Premi SPAZIO, freccia SU o tocca per saltare'}</p>
        <div className={`flex ${isMobile ? 'justify-center gap-2 text-xs' : 'justify-center gap-4'} text-xs`}>
          <span><span className="font-semibold">⚡</span> Boost</span>
          <span><span className="font-semibold">🌲</span> -100pt</span>
          <span><span className="font-semibold">⛰️</span> Game Over</span>
        </div>
      </div>

      {/* Spazi Pubblicitari Integrati */}
      <div className={`space-y-2 ${isMobile ? 'mt-2 -mx-4 px-4' : 'mt-4'} w-full`}>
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