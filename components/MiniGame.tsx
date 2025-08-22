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
}

const GAME_WIDTH = 800;
const GAME_HEIGHT = 200;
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
  const [gameState, setGameState] = useState<GameState>({
    isJumping: false,
    isGameOver: false,
    score: 0,
    obstacles: [],
    gameSpeed: 3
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
      e.preventDefault();
      jump();
    };

    document.addEventListener('keydown', handleKeyPress);
    document.addEventListener('click', handleClick);
    document.addEventListener('touchstart', handleTouch);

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
      gameSpeed: 3
    });
    lastObstacleRef.current = 0;
  }, []);

  // Controllo collisioni
  const checkCollisions = useCallback(() => {
    const playerX = 100;
    const playerY = gameState.isJumping ? GAME_HEIGHT - PLAYER_SIZE - JUMP_HEIGHT : GAME_HEIGHT - PLAYER_SIZE;
    
    return gameState.obstacles.some(obstacle => {
      const obstacleLeft = obstacle.x;
      const obstacleRight = obstacle.x + OBSTACLE_WIDTH;
      const obstacleTop = GAME_HEIGHT - 40;
      
      // Collisione più precisa: il giocatore deve essere effettivamente a terra
      const isPlayerOnGround = !gameState.isJumping || playerY + PLAYER_SIZE > obstacleTop;
      
      return (
        playerX + 5 < obstacleRight &&
        playerX + PLAYER_SIZE - 5 > obstacleLeft &&
        isPlayerOnGround
      );
    });
  }, [gameState.obstacles, gameState.isJumping]);

  // Loop principale del gioco
  useEffect(() => {
    if (gameState.isGameOver || showCompletionModal) return;

    const gameLoop = () => {
      setGameState(prev => {
        const newObstacles = prev.obstacles
          .map(obstacle => ({ ...obstacle, x: obstacle.x - prev.gameSpeed }))
          .filter(obstacle => obstacle.x > -OBSTACLE_WIDTH);

        // Aggiungi nuovi ostacoli
        const now = Date.now();
        if (now - lastObstacleRef.current > 2000 + Math.random() * 1500) {
          const obstacleTypes: Array<'mountain' | 'tree' | 'lightning'> = ['mountain', 'tree', 'lightning'];
          newObstacles.push({
            id: now,
            x: GAME_WIDTH,
            type: obstacleTypes[Math.floor(Math.random() * obstacleTypes.length)]
          });
          lastObstacleRef.current = now;
        }

        // Incrementa punteggio e velocità
        const newScore = prev.score + 1;
        const newSpeed = Math.min(3 + Math.floor(newScore / 800) * 0.5, 6);

        return {
          ...prev,
          obstacles: newObstacles,
          score: newScore,
          gameSpeed: newSpeed
        };
      });

      // Controlla collisioni
      if (checkCollisions()) {
        setGameState(prev => ({ ...prev, isGameOver: true }));
        return;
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
      case 'mountain': return <span className="text-2xl">⛰️</span>;
      case 'tree': return <span className="text-2xl">🌲</span>;
      case 'lightning': return <span className="text-2xl">⚡</span>;
      default: return <span className="text-2xl">⛰️</span>;
    }
  };

  return (
    <div className="flex flex-col items-center justify-center p-8 space-y-6 w-full h-full bg-gradient-to-b from-sky-200 to-green-200">
      {/* Informazioni del gioco */}
      <div className="text-center space-y-2">
        <p className="text-xl font-bold text-slate-800">{message || "Mentre aspetti, gioca!"}</p>
        <p className="text-slate-600 text-sm">{description || "Premi SPAZIO o tocca per saltare gli ostacoli"}</p>
        <div className="flex gap-4 text-sm font-semibold">
          <span className="text-blue-600">Punteggio: {gameState.score}</span>
          <span className="text-purple-600">Velocità: {gameState.gameSpeed.toFixed(1)}x</span>
        </div>
      </div>

      {/* Area di gioco */}
      <div 
        ref={gameContainerRef}
        className="relative bg-gradient-to-b from-sky-100 to-green-100 border-2 border-slate-300 rounded-lg overflow-hidden cursor-pointer"
        style={{ width: GAME_WIDTH, height: GAME_HEIGHT }}
        onClick={jump}
      >
        {/* Bottone per andare allo studio - visibile solo dopo aver cliccato "Continua a giocare" */}
        {showStudioButton && (
          <div className="absolute top-4 right-4 z-10">
            <button
              onClick={(e) => {
                e.stopPropagation();
                onGameComplete?.();
              }}
              className="flex items-center gap-2 px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors text-sm shadow-lg"
            >
              <span className="text-sm">📚</span>
              Vai allo Studio
            </button>
          </div>
        )}
        {/* Sfondo con nuvole */}
        <div className="absolute inset-0">
          <div className="absolute top-4 left-10 w-12 h-6 bg-white rounded-full opacity-70 animate-pulse"></div>
          <div className="absolute top-8 right-20 w-16 h-8 bg-white rounded-full opacity-50 animate-pulse" style={{ animationDelay: '1s' }}></div>
          <div className="absolute top-6 left-1/2 w-10 h-5 bg-white rounded-full opacity-60 animate-pulse" style={{ animationDelay: '0.5s' }}></div>
        </div>

        {/* Terreno */}
        <div className="absolute bottom-0 w-full h-8 bg-green-400 border-t-2 border-green-500"></div>

        {/* Personaggio */}
        <div
          ref={playerRef}
          className="absolute"
          style={{
            left: '100px',
            bottom: gameState.isJumping ? `${8 + JUMP_HEIGHT}px` : '8px',
            transition: gameState.isJumping ? 'bottom 0.3s ease-out' : 'bottom 0.3s ease-in'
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

        {/* Game Over overlay */}
        {gameState.isGameOver && (
          <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center">
            <div className="bg-white p-6 rounded-lg text-center space-y-4">
              <h3 className="text-xl font-bold text-red-600">Game Over!</h3>
              <p className="text-gray-600">Punteggio finale: {gameState.score}</p>
              <button
                onClick={resetGame}
                className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 transition-colors"
              >
                Riprova
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Istruzioni */}
      <div className="text-center text-sm text-slate-500 space-y-1">
        <p>🎮 Premi SPAZIO, freccia SU o tocca per saltare</p>
        <p>🏆 Evita gli ostacoli e accumula punti!</p>
      </div>

      {/* Modale di completamento */}
      {showCompletionModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-8 rounded-lg text-center space-y-6 max-w-md mx-4">
            <div className="text-6xl mb-4">🎉</div>
            <h3 className="text-2xl font-bold text-green-600">Elaborazione Completata!</h3>
            <p className="text-gray-600">Il tuo materiale di studio è pronto.</p>
            <p className="text-sm text-gray-500">Punteggio finale: {gameState.score}</p>
            <div className="flex gap-3 justify-center">
              <button
                onClick={() => {
                  setShowCompletionModal(false);
                  setShowStudioButton(true);
                }}
                className="flex items-center gap-2 px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
              >
                <span className="text-lg">▶️</span>
                Continua a Giocare
              </button>
              <button
                onClick={() => {
                  setShowCompletionModal(false);
                  onGameComplete?.();
                }}
                className="flex items-center gap-2 px-6 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors"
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