import React, { useState, useEffect, useCallback, useRef } from 'react';
import { GameCharacter } from './GameCharacter';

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
  gameSpeed: number;
  baseSpeed: number;
  speedBoostEndTime: number;
  damageEffectEndTime: number;
}

const GAME_WIDTH = 800;
const GAME_HEIGHT = 200;
const MOBILE_GAME_WIDTH = 350;
const MOBILE_GAME_HEIGHT = 180;
const PLAYER_SIZE = 40;
const OBSTACLE_WIDTH = 30;
const JUMP_HEIGHT = 100;
const JUMP_DURATION = 800;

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
    gameSpeed: 3,
    baseSpeed: 3,
    speedBoostEndTime: 0,
    damageEffectEndTime: 0
  });
  
  const [showCompletionModal, setShowCompletionModal] = useState(false);
  const [showStudioButton, setShowStudioButton] = useState(false);
  const [hasShownCompletionModal, setHasShownCompletionModal] = useState(false);
  const gameLoopRef = useRef<number>();
  const lastObstacleRef = useRef<number>(0);
  const playerRef = useRef<HTMLDivElement>(null);
  const gameContainerRef = useRef<HTMLDivElement>(null);

  // Gestione del salto
  const jump = useCallback(() => {
    if (!gameState.isJumping && !gameState.isGameOver) {
      setGameState(prev => ({ ...prev, isJumping: true }));
      setTimeout(() => {
        setGameState(prev => ({ ...prev, isJumping: false }));
      }, JUMP_DURATION);
    }
  }, [gameState.isJumping, gameState.isGameOver]);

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
    setGameState({
      isJumping: false,
      isGameOver: false,
      score: 0,
      obstacles: [],
      gameSpeed: 3,
      baseSpeed: 3,
      speedBoostEndTime: 0,
      damageEffectEndTime: 0
    });
    lastObstacleRef.current = 0;
  }, []);

  // Controllo collisioni
  const checkCollisions = useCallback(() => {
    const playerX = isMobile ? 60 : 100;
    const gameHeight = isMobile ? MOBILE_GAME_HEIGHT : GAME_HEIGHT;
    const jumpHeight = isMobile ? JUMP_HEIGHT * 0.8 : JUMP_HEIGHT;
    const playerY = gameState.isJumping ? gameHeight - PLAYER_SIZE - jumpHeight : gameHeight - PLAYER_SIZE;
    
    return gameState.obstacles.find(obstacle => {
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
    if (gameState.isGameOver || showCompletionModal) return;

    const gameLoop = () => {
      setGameState(prev => {
        const now = Date.now();
        let newState = { ...prev };

        // Gestisci effetti temporanei
        if (now > prev.speedBoostEndTime && prev.gameSpeed === 6) {
          newState.gameSpeed = prev.baseSpeed;
        }
        if (now > prev.damageEffectEndTime) {
          newState.damageEffectEndTime = 0;
        }

        const newObstacles = prev.obstacles
          .map(obstacle => ({ ...obstacle, x: obstacle.x - newState.gameSpeed }))
          .filter(obstacle => obstacle.x > -OBSTACLE_WIDTH);

        // Aggiungi nuovi ostacoli (frequenza aumentata)
        if (now - lastObstacleRef.current > 1200 + Math.random() * 800) {
          const obstacleTypes: Array<'mountain' | 'tree' | 'lightning'> = ['mountain', 'tree', 'lightning'];
          const gameWidth = isMobile ? (gameContainerRef.current?.offsetWidth || MOBILE_GAME_WIDTH) : GAME_WIDTH;
          newObstacles.push({
            id: now,
            x: gameWidth,
            type: obstacleTypes[Math.floor(Math.random() * obstacleTypes.length)]
          });
          lastObstacleRef.current = now;
        }

        // Incrementa punteggio e velocità base
        const newScore = prev.score + 1;
        const newBaseSpeed = Math.min(3 + Math.floor(newScore / 800) * 0.5, 6);
        if (newState.gameSpeed !== 6) { // Solo se non c'è boost attivo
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
              // Boost velocità a x6 per 6 secondi
              newState.gameSpeed = 6;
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
      {/* Informazioni del gioco */}
      <div className="text-center space-y-2">
        <p className="text-xl font-bold text-slate-800">{message || "Mentre aspetti, gioca!"}</p>
        <p className="text-slate-600 text-sm">{description || "Premi SPAZIO o tocca per saltare gli ostacoli"}</p>
        <div className="flex gap-4 text-sm font-semibold">
          <span className="text-blue-600">Punteggio: {gameState.score}</span>
          <span className={`${
            gameState.speedBoostEndTime > Date.now() ? 'text-yellow-500 animate-pulse' : 
            gameState.damageEffectEndTime > 0 ? 'text-red-500' : 
            'text-purple-600'
          }`}>
            Velocità: {gameState.gameSpeed.toFixed(1)}x
            {gameState.speedBoostEndTime > Date.now() && ' ⚡'}
            {gameState.damageEffectEndTime > 0 && ' 💥'}
          </span>
        </div>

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
        onClick={jump}
      >
        {/* Bottone per andare allo studio - visibile solo dopo aver cliccato "Continua a giocare" */}
        {showStudioButton && (
          <div className={`absolute top-2 right-2 z-10 ${isMobile ? 'top-1 right-1' : 'top-4 right-4'}`}>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onGameComplete?.();
              }}
              className={`flex items-center gap-1 px-2 py-1 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors shadow-lg ${
                isMobile ? 'text-xs px-2 py-1' : 'text-sm px-4 py-2'
              }`}
            >
              <span className={isMobile ? 'text-xs' : 'text-sm'}>📚</span>
              {isMobile ? 'Studio' : 'Vai allo Studio'}
            </button>
          </div>
        )}
        {/* Sfondo con nuvole - ridotte su mobile per performance */}
        <div className="absolute inset-0">
          {!isMobile && (
            <>
              <div className="absolute top-4 left-10 w-12 h-6 bg-white rounded-full opacity-70 animate-pulse"></div>
              <div className="absolute top-8 right-20 w-16 h-8 bg-white rounded-full opacity-50 animate-pulse" style={{ animationDelay: '1s' }}></div>
              <div className="absolute top-6 left-1/2 w-10 h-5 bg-white rounded-full opacity-60 animate-pulse" style={{ animationDelay: '0.5s' }}></div>
            </>
          )}
          {isMobile && (
            <div className="absolute top-4 left-1/2 w-8 h-4 bg-white rounded-full opacity-60"></div>
          )}
        </div>

        {/* Terreno */}
        <div className="absolute bottom-0 w-full h-8 bg-green-400 border-t-2 border-green-500"></div>

        {/* Personaggio */}
        <div
          ref={playerRef}
          className="absolute"
          style={{
            left: isMobile ? '60px' : '100px',
            bottom: gameState.isJumping ? `${8 + (isMobile ? JUMP_HEIGHT * 0.8 : JUMP_HEIGHT)}px` : '8px',
            transition: isMobile ? 
              (gameState.isJumping ? 'bottom 0.25s ease-out' : 'bottom 0.25s ease-in') :
              (gameState.isJumping ? 'bottom 0.3s ease-out' : 'bottom 0.3s ease-in')
          }}
        >
          <GameCharacter 
            isJumping={gameState.isJumping}
            customSvg={customCharacterSvg}
            size={PLAYER_SIZE}
          />
        </div>

        {/* Ostacoli */}
        {gameState.obstacles.map(obstacle => (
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

      {/* Istruzioni compatte sotto il gioco */}
      <div className={`text-center text-slate-500 px-2 ${
        isMobile ? 'text-xs space-y-1' : 'text-sm space-y-2'
      }`}>
        <p className="font-medium">🎮 {isMobile ? 'Tocca per saltare' : 'Premi SPAZIO, freccia SU o tocca per saltare'}</p>
        <div className={`flex ${isMobile ? 'flex-col space-y-1' : 'justify-center gap-4'} text-xs`}>
          <span><span className="font-semibold">⚡ Fulmine:</span> Boost velocità</span>
          <span><span className="font-semibold">🌲 Albero:</span> Rallenta e -100 punti</span>
          <span><span className="font-semibold">⛰️ Montagna:</span> Game Over</span>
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