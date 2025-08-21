import { useMemo, useState, useEffect, useCallback } from "react";

const PLAYERS = {
  1: { name: "Azul", short: "AZ", color: "#3b82f6" },
  2: { name: "Vermelho", short: "VM", color: "#ef4444" },
};

type Owner = 0 | 1 | 2;

function range(n: number) {
  return Array.from({ length: n }, (_, i) => i);
}

function classNames(...xs: Array<string | undefined | false>) {
  return xs.filter(Boolean).join(" ");
}

function generateMatrix(exclude: string[]): { mat: number[][]; det: number } {
  let matrix: number[][];
  let det: number;
  let key: string;
  do {
    matrix = [
      [Math.floor(Math.random() * 9) + 1, Math.floor(Math.random() * 9) + 1],
      [Math.floor(Math.random() * 9) + 1, Math.floor(Math.random() * 9) + 1],
    ];
    det = matrix[0][0] * matrix[1][1] - matrix[0][1] * matrix[1][0];
    key = `${matrix[0][0]},${matrix[0][1]};${matrix[1][0]},${matrix[1][1]}`;
  } while (exclude.includes(key));
  exclude.push(key);
  return { mat: matrix, det };
}

export default function PintandoMatriz() {
  const [N, setN] = useState(8); // Aumentado para 8x8 como padrão
  const [turn, setTurn] = useState<1 | 2>(1);
  const [board, setBoard] = useState<Owner[]>(() => Array(64).fill(0)); // 8x8 = 64
  const [score, setScore] = useState({ 1: 0, 2: 0 });
  const [painted, setPainted] = useState(0);
  const [winner, setWinner] = useState<number>(0);
  const [quiz, setQuiz] = useState<{ open: boolean; mat: number[][]; det: number; message?: string }>({ open: false, mat: [], det: 0 });
  const [usedMatrices, setUsedMatrices] = useState<string[]>([]);
  const [pendingClick, setPendingClick] = useState<{ row: number; col: number } | null>(null);
  const [timeLeft, setTimeLeft] = useState(300); // Aumentado para 5 minutos

  const resetBoard = useCallback((size = N) => {
    setBoard(Array(size * size).fill(0));
    setScore({ 1: 0, 2: 0 });
    setPainted(0);
    setTurn(1);
    setWinner(0);
    setUsedMatrices([]);
    setTimeLeft(300);
    setQuiz({ open: false, mat: [], det: 0 });
    setPendingClick(null);
  }, [N]);

  const total = useMemo(() => N * N, [N]);
  const idxOf = useCallback((row: number, col: number) => row * N + col, [N]);

  const applyPaint = useCallback((idx: number, player: 1 | 2) => {
    setBoard((prev) => {
      const next = [...prev];
      const before = next[idx];
      if (before === player) return prev;

      setScore((s) => {
        const ns = { ...s };
        if (before === 1) ns[1] = Math.max(0, ns[1] - 1);
        if (before === 2) ns[2] = Math.max(0, ns[2] - 1);
        ns[player] = ns[player] + 1;
        return ns;
      });
      if (before === 0) setPainted((p) => p + 1);
      next[idx] = player;
      return next;
    });
  }, []);

  const applyPaintBomb2x2 = useCallback((row: number, col: number, player: 1 | 2) => {
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 2; c++) {
        const newRow = row + r;
        const newCol = col + c;
        if (newRow >= 0 && newRow < N && newCol >= 0 && newCol < N) {
          const idx = idxOf(newRow, newCol);
          applyPaint(idx, player);
        }
      }
    }
  }, [N, idxOf, applyPaint]);

  const endTurn = useCallback(() => {
    setPainted((p) => {
      const willEnd = p >= total;
      if (willEnd) {
        setWinner(score[1] === score[2] ? 0 : score[1] > score[2] ? 1 : 2);
        return p;
      }
      setTurn((t) => (t === 1 ? 2 : 1));
      return p;
    });
  }, [total, score]);

  const askQuiz = useCallback(() => {
    const { mat, det } = generateMatrix(usedMatrices);
    setQuiz({ open: true, mat, det, message: '' });
  }, [usedMatrices]);

  const resolveQuiz = useCallback((ok: boolean) => {
    if (!pendingClick) return;
    const player = turn;
    if (ok) {
      const chance = Math.random();
      if (chance < 0.3) {
        setQuiz((q) => ({ ...q, message: 'BOMBA DE TINTA!!!!💣💣' }));
        setTimeout(() => {
          applyPaintBomb2x2(pendingClick.row, pendingClick.col, player);
          endTurn();
          setQuiz({ open: false, mat: [], det: 0, message: '' });
          setPendingClick(null);
        }, 1000);
      } else {
        setQuiz((q) => ({ ...q, message: 'Resposta correta!' }));
        setTimeout(() => {
          const idx = idxOf(pendingClick.row, pendingClick.col);
          applyPaint(idx, player);
          endTurn();
          setQuiz({ open: false, mat: [], det: 0, message: '' });
          setPendingClick(null);
        }, 1000);
      }
    } else {
      setQuiz((q) => ({ ...q, message: `Resposta errada! Determinante correto: ${quiz.det}` }));
      setTimeout(() => {
        endTurn();
        setQuiz({ open: false, mat: [], det: 0, message: '' });
        setPendingClick(null);
      }, 1500);
    }
  }, [pendingClick, turn, quiz.det, applyPaintBomb2x2, endTurn, idxOf, applyPaint]);

  const handleCellClick = useCallback((row: number, col: number) => {
    if (winner !== 0 || quiz.open) return;
    const idx = idxOf(row, col);
    if (board[idx] !== 0) return; // Não permitir clicar em células já ocupadas
    
    setPendingClick({ row, col });
    askQuiz();
  }, [winner, quiz.open, idxOf, board, askQuiz]);

  const handleResize = useCallback((size: number) => {
    setN(size);
    setTimeout(() => resetBoard(size), 0);
  }, [resetBoard]);

  const endGameByTime = useCallback(() => {
    const winnerByTime = score[1] === score[2] ? 0 : score[1] > score[2] ? 1 : 2;
    setWinner(winnerByTime);
  }, [score]);

  useEffect(() => {
    if (winner !== 0) return;
    if (timeLeft <= 0) {
      endGameByTime();
      return;
    }
    const timer = setInterval(() => setTimeLeft(t => t - 1), 1000);
    return () => clearInterval(timer);
  }, [timeLeft, winner, endGameByTime]);

  // Calcular tamanho das células baseado no tamanho do tabuleiro
  const cellSize = useMemo(() => {
    if (N <= 6) return 70;
    if (N <= 8) return 60;
    if (N <= 10) return 50;
    return 40;
  }, [N]);

  // Função auxiliar para obter informações do jogador com fallback seguro
  const getPlayerInfo = (playerId: number) => {
    if (playerId === 0) return { name: "Empate", short: "EMP", color: "#6b7280" };
    return PLAYERS[playerId as keyof typeof PLAYERS];
  };

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-blue-50 to-purple-50 text-slate-800 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-7xl flex flex-col items-center"> {/* Aumentado para max-w-7xl */}
        {/* Header com título e controles */}
        <header className="w-full bg-white rounded-2xl p-6 shadow-lg mb-6 border border-slate-200">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="text-center md:text-left">
              <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                Pintando a Matriz
              </h1>
              <p className="text-slate-600 mt-1">Jogo educativo de matemática e estratégia</p>
            </div>
            
            <div className="flex flex-wrap items-center justify-center gap-2">
              {[6, 8, 10, 12].map((s) => ( // Opções maiores de tabuleiro
                <button 
                  key={s} 
                  onClick={() => handleResize(s)} 
                  className={classNames(
                    "px-4 py-2 rounded-full border transition-all duration-200 font-medium",
                    s === N 
                      ? "bg-blue-600 text-white border-blue-600 shadow-md" 
                      : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"
                  )}
                >
                  {s}×{s}
                </button>
              ))}
              <button 
                onClick={() => resetBoard()} 
                className="px-4 py-2 rounded-full bg-emerald-500 text-white hover:bg-emerald-600 transition border border-emerald-600 font-medium shadow-md"
              >
                Reiniciar
              </button>
            </div>
          </div>
        </header>

        {/* Conteúdo principal */}
        <div className="w-full grid grid-cols-1 xl:grid-cols-[1fr,400px] gap-6">
          {/* Tabuleiro - Agora com tamanho responsivo */}
          <div className="bg-white rounded-2xl p-6 shadow-xl border border-slate-200 flex flex-col items-center">
            <div className="mb-4 w-full flex justify-between items-center">
              <h2 className="text-xl font-semibold text-slate-800">Tabuleiro</h2>
              <div className="text-sm font-medium bg-slate-100 px-3 py-1 rounded-full">
                Progresso: <span className="font-bold">{painted}</span> / <span className="font-bold">{total}</span>
              </div>
            </div>
            
            <div className="w-full flex justify-center overflow-auto py-2">
              <div className="rounded-xl overflow-hidden border-2 border-slate-300 bg-white shadow-md" 
                   style={{ width: `${cellSize * N + 4}px`, maxWidth: '100%' }}>
                <div className="grid" style={{ gridTemplateColumns: `repeat(${N}, minmax(0, 1fr))` }}>
                  {range(N).map((r) => range(N).map((c) => {
                    const idx = idxOf(r, c);
                    const owner = board[idx];
                    const color = owner === 0 ? "#f8fafc" : PLAYERS[owner as keyof typeof PLAYERS].color;
                    return (
                      <button 
                        key={`${r}-${c}`} 
                        onClick={() => handleCellClick(r, c)} 
                        className="relative border flex items-center justify-center transition-all duration-200 border-slate-300 hover:brightness-110 hover:scale-105 hover:z-10 hover:shadow-md"
                        style={{ 
                          backgroundColor: color,
                          width: `${cellSize}px`,
                          height: `${cellSize}px`
                        }}
                        disabled={winner !== 0 || quiz.open}
                      >
                        {owner !== 0 && (
                          <span className="absolute bottom-1 right-1 text-xs font-bold opacity-90 text-white px-1 rounded">
                            {PLAYERS[owner as keyof typeof PLAYERS].short}
                          </span>
                        )}
                        {owner === 0 && (
                          <span className="text-xs text-slate-400 opacity-70">{r*N + c + 1}</span>
                        )}
                      </button>
                    );
                  }))}
                </div>
              </div>
            </div>
          </div>

          {/* Painel lateral */}
          <aside className="bg-white rounded-2xl p-6 shadow-xl border border-slate-200 flex flex-col gap-6">
            {/* Status do jogo */}
            <section className="space-y-4">
              <h2 className="text-xl font-semibold text-slate-800 border-b pb-2">Status do Jogo</h2>
              
              <div className="p-4 rounded-xl border border-slate-200 bg-gradient-to-r from-slate-50 to-slate-100 flex items-center justify-between font-bold shadow-sm">
                <div className="flex items-center gap-3">
                  <span className="inline-block w-5 h-5 rounded-full shadow-sm" style={{ backgroundColor: PLAYERS[turn].color }} />
                  Vez de: <span style={{ color: PLAYERS[turn].color }}>{PLAYERS[turn].name}</span>
                </div>
                <div className="w-5 h-5 rounded-full bg-slate-300 animate-pulse"></div>
              </div>
              
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200">
                <div className="text-center font-bold text-amber-800">
                  ⏱️ Tempo: {Math.floor(timeLeft / 60)}:{String(timeLeft % 60).padStart(2, '0')}
                </div>
                <div className="w-full bg-slate-200 h-2 rounded-full mt-2 overflow-hidden">
                  <div 
                    className="h-full bg-gradient-to-r from-blue-500 to-purple-500 transition-all duration-1000" 
                    style={{ width: `${(timeLeft / 300) * 100}%` }}
                  ></div>
                </div>
              </div>
            </section>

            {/* Placar */}
            <section className="space-y-4">
              <h2 className="text-xl font-semibold text-slate-800 border-b pb-2">Placar</h2>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 rounded-xl border border-blue-200 bg-gradient-to-b from-blue-50 to-blue-100 flex flex-col items-center shadow-sm">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="inline-block w-4 h-4 rounded-full shadow-sm" style={{ backgroundColor: PLAYERS[1].color }} />
                    <span className="font-semibold" style={{ color: PLAYERS[1].color }}>Azul</span>
                  </div>
                  <div className="text-3xl font-bold text-blue-700">{score[1]}</div>
                </div>
                
                <div className="p-4 rounded-xl border border-red-200 bg-gradient-to-b from-red-50 to-red-100 flex flex-col items-center shadow-sm">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="inline-block w-4 h-4 rounded-full shadow-sm" style={{ backgroundColor: PLAYERS[2].color }} />
                    <span className="font-semibold" style={{ color: PLAYERS[2].color }}>Vermelho</span>
                  </div>
                  <div className="text-3xl font-bold text-red-700">{score[2]}</div>
                </div>
              </div>
            </section>

            {/* Instruções */}
            <section className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
              <h3 className="font-semibold text-slate-700">Como jogar:</h3>
              <ul className="text-sm text-slate-600 space-y-1">
                <li>• Clique em uma célula para responder uma questão</li>
                <li>• Calcule o determinante da matriz 2x2</li>
                <li>• Resposta correta conquista a célula</li>
                <li>• 30% de chance de ganhar uma bomba 2x2!</li>
                <li>• Maior área pintada ao final vence</li>
              </ul>
            </section>
          </aside>
        </div>
      </div>

      {/* Modal do Quiz */}
      {quiz.open && pendingClick && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-md flex items-center justify-center p-4 z-50">
          <div className="w-full max-w-md bg-white border border-slate-300 rounded-2xl p-6 shadow-2xl text-center animate-pop-in">
            <div className="w-14 h-14 mx-auto mb-4 bg-gradient-to-r from-blue-500 to-purple-500 rounded-full flex items-center justify-center text-white font-bold text-xl">
              ?
            </div>
            <h3 className="text-2xl font-bold text-slate-800 mb-2">Desafio Matemático</h3>
            <p className="text-slate-600 mb-1">Calcule o determinante da matriz:</p>
            
            <div className="my-4 flex justify-center">
              <div className="bg-slate-100 p-4 rounded-lg border border-slate-300">
                <div className="text-center font-mono text-xl">
                  <div>[{quiz.mat[0][0]}, {quiz.mat[0][1]}]</div>
                  <div>[{quiz.mat[1][0]}, {quiz.mat[1][1]}]</div>
                </div>
              </div>
            </div>
            
            <input 
              autoFocus 
              type="number"
              className="w-full px-4 py-3 rounded-lg bg-slate-50 border border-slate-300 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200 text-center text-xl font-medium"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  const val = parseInt((e.target as HTMLInputElement).value, 10);
                  resolveQuiz(val === quiz.det);
                }
              }}
              placeholder="Digite o determinante"
            />
            
            {quiz.message && (
              <p className={`mt-4 text-lg font-semibold ${
                quiz.message.includes('correta') || quiz.message.includes('BOMBA') 
                  ? 'text-green-600' 
                  : 'text-red-600'
              }`}>
                {quiz.message}
              </p>
            )}
            
            <p className="text-sm text-slate-500 mt-4">Pressione Enter para enviar</p>
          </div>
        </div>
      )}

      {/* Tela de fim de jogo */}
      {winner !== 0 && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-md flex items-center justify-center p-4 z-40">
          <div className="w-full max-w-md bg-white border border-slate-300 rounded-2xl p-8 shadow-2xl text-center animate-pop-in">
            <div className="w-20 h-20 mx-auto mb-6 rounded-full flex items-center justify-center text-4xl"
                 style={{ backgroundColor: getPlayerInfo(winner).color, color: 'white' }}>
              {winner === 0 ? '=' : '🏆'}
            </div>
            
            <h3 className="text-3xl font-extrabold text-slate-800 mb-2">Fim de Jogo!</h3>
            <p className="text-xl mb-2" style={{ color: getPlayerInfo(winner).color }}>
              {getPlayerInfo(winner).name} {winner !== 0 && "Venceu!"}
            </p>
            
            <div className="my-6 grid grid-cols-2 gap-4">
              <div className="p-3 rounded-xl bg-blue-50 border border-blue-200">
                <div className="text-sm text-blue-700">Azul</div>
                <div className="text-2xl font-bold text-blue-800">{score[1]}</div>
              </div>
              <div className="p-3 rounded-xl bg-red-50 border border-red-200">
                <div className="text-sm text-red-700">Vermelho</div>
                <div className="text-2xl font-bold text-red-800">{score[2]}</div>
              </div>
            </div>
            
            <button 
              onClick={() => resetBoard()} 
              className="px-6 py-3 rounded-lg bg-gradient-to-r from-blue-500 to-purple-500 text-white font-semibold hover:from-blue-600 hover:to-purple-600 transition-all shadow-md"
            >
              Jogar Novamente
            </button>
          </div>
        </div>
      )}

      {/* Adicionando animação personalizada */}
      <style>
        {`
          @keyframes pop-in {
            0% { transform: scale(0.8); opacity: 0; }
            100% { transform: scale(1); opacity: 1; }
          }
          .animate-pop-in {
            animation: pop-in 0.3s ease-out forwards;
          }
        `}
      </style>
    </div>
  );
}