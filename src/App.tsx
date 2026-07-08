import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ethers } from 'ethers';
import { Attribution } from 'ox/erc8021';
import { CONTRACT_ABI, CONTRACT_ADDRESS, BASE_CHAIN_HEX, BASE_RPC } from './contract';
import { HUD } from './components/HUD';
import { Board } from './components/Board';
import { Point, generateBoard, COLS, ROWS, findPath, shuffle } from './utils/gameLogic';
import './index.css';

const DATA_SUFFIX = Attribution.toDataSuffix({ codes: ['bc_c0cv2blg'] });

function spawnParticles(el: HTMLElement) {
  if (!el) return;
  const rect = el.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const emojis = ['⚡', '✨', '💛', '⭐', '🌟'];
  for (let i = 0; i < 6; i++) {
    const sp = document.createElement('div');
    sp.className = 'sparkle';
    sp.textContent = emojis[Math.floor(Math.random() * emojis.length)];
    const angle = (i / 6) * Math.PI * 2;
    const dist = 50 + Math.random() * 40;
    sp.style.left = cx + 'px';
    sp.style.top = cy + 'px';
    sp.style.setProperty('--dx', Math.cos(angle) * dist + 'px');
    sp.style.setProperty('--dy', Math.sin(angle) * dist + 'px');
    document.body.appendChild(sp);
    setTimeout(() => sp.remove(), 900);
  }
}

function spawnCombo(el: HTMLElement, combo: number) {
  if (!el) return;
  const rect = el.getBoundingClientRect();
  const div = document.createElement('div');
  div.className = 'combo-text';
  div.textContent = `COMBO x${combo}!`;
  div.style.left = (rect.left + rect.width / 2) + 'px';
  div.style.top = rect.top + 'px';
  document.body.appendChild(div);
  setTimeout(() => div.remove(), 950);
}

export default function App() {
  const [board, setBoard] = useState<(string | null)[][]>([]);
  const [selected, setSelected] = useState<Point | null>(null);
  const [score, setScore] = useState(0);
  const [pairsLeft, setPairsLeft] = useState(0);
  const [timerVal, setTimerVal] = useState(0);
  const [combo, setCombo] = useState(1);
  const [hintCells, setHintCells] = useState<Point[]>([]);
  const [matchedCells, setMatchedCells] = useState<Point[]>([]);
  const [msg, setMsg] = useState('▶ Click 2 matching Pikachu to connect!');
  const [isGameOver, setIsGameOver] = useState(false);
  const [isPathAnimating, setIsPathAnimating] = useState(false);

  // Web3 State
  const [walletAddress, setWalletAddress] = useState<string | null>(null);
  const [signer, setSigner] = useState<ethers.JsonRpcSigner | null>(null);
  const [feeContract, setFeeContract] = useState<ethers.Contract | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [txStatus, setTxStatus] = useState<string | null>(null);

  const totalPairsRef = useRef(0);
  const lastMatchTimeRef = useRef(0);
  const timerIntRef = useRef<number | null>(null);
  const boardCompRef = useRef<{ animatePath: (path: Point[], onDone: () => void) => void }>(null);

  const connectWallet = async () => {
    // @ts-ignore
    if (!window.ethereum) {
      setTxStatus('MetaMask is required to play this game.');
      return;
    }
    try {
      // @ts-ignore
      const wProvider = new ethers.BrowserProvider(window.ethereum);
      await wProvider.send('eth_requestAccounts', []);

      try {
        // @ts-ignore
        await window.ethereum.request({
          method: 'wallet_switchEthereumChain',
          params: [{ chainId: BASE_CHAIN_HEX }],
        });
      } catch (err: any) {
        if (err.code === 4902) {
          // @ts-ignore
          await window.ethereum.request({
            method: 'wallet_addEthereumChain',
            params: [
              {
                chainId: BASE_CHAIN_HEX,
                chainName: 'Base',
                nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
                rpcUrls: [BASE_RPC],
                blockExplorerUrls: ['https://basescan.org'],
              },
            ],
          });
        } else {
          throw err;
        }
      }

      const wSigner = await wProvider.getSigner();
      const addr = await wSigner.getAddress();

      setSigner(wSigner);
      setWalletAddress(addr);
      setTxStatus('Wallet connected!');

      if (CONTRACT_ADDRESS && CONTRACT_ADDRESS !== '0x0000000000000000000000000000000000000000') {
        const contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, wSigner);
        setFeeContract(contract);
      }
    } catch (err) {
      console.error(err);
      setTxStatus('Failed to connect wallet. Please try again.');
    }
  };

  const handleStartGame = async () => {
    if (isPlaying) return;
    
    if (feeContract && signer) {
      try {
        setTxStatus('Waiting for Game Start Fee payment...');
        const fee = await feeContract.gameStartFee();
        const txReq = await feeContract.payGameStart.populateTransaction({ value: fee });
        txReq.data = txReq.data + DATA_SUFFIX.slice(2);
        const tx = await signer.sendTransaction(txReq);
        await tx.wait();
        setTxStatus('Game Start Fee paid successfully! Starting game...');
      } catch (e) {
        console.error(e);
        setTxStatus('Game Start Fee failed or rejected!');
        return; // Do not start if fee fails
      }
    }

    setIsPlaying(true);
    startNewGame();
  };

  const handleGameOverHook = async () => {
    setIsPlaying(false);
    if (feeContract && signer) {
      try {
        setTxStatus('Waiting for Game End Fee payment...');
        const fee = await feeContract.gameEndFee();
        const txReq = await feeContract.payGameEnd.populateTransaction({ value: fee });
        txReq.data = txReq.data + DATA_SUFFIX.slice(2);
        const tx = await signer.sendTransaction(txReq);
        await tx.wait();
        setTxStatus('Game End Fee paid successfully!');
      } catch (e) {
        console.error(e);
        setTxStatus('Game End Fee failed or rejected!');
      }
    }
  };

  const startNewGame = useCallback(() => {
    if (timerIntRef.current) clearInterval(timerIntRef.current);
    
    const newBoard = generateBoard();
    const pairs = (COLS * ROWS) / 2;
    
    setBoard(newBoard);
    setSelected(null);
    setScore(0);
    setCombo(1);
    setPairsLeft(pairs);
    totalPairsRef.current = pairs;
    setTimerVal(0);
    setHintCells([]);
    setMatchedCells([]);
    setIsGameOver(false);
    setIsPathAnimating(false);
    setMsg('▶ Click 2 matching Pikachu to connect!');
    
    timerIntRef.current = window.setInterval(() => {
      setTimerVal(v => v + 1);
    }, 1000);
  }, []);

  const doHint = () => {
    if (isGameOver || isPathAnimating) return;
    setHintCells([]);
    
    const cells: Point[] = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (board[r][c] !== null) cells.push({ r, c });
      }
    }

    for (let i = 0; i < cells.length; i++) {
      for (let j = i + 1; j < cells.length; j++) {
        const a = cells[i];
        const b = cells[j];
        if (board[a.r][a.c] === board[b.r][b.c] && findPath(a.r, a.c, b.r, b.c, board)) {
          setHintCells([a, b]);
          setScore(s => Math.max(0, s - 5));
          animateMsg('💡 Hint used (-5 pts)');
          return;
        }
      }
    }
    animateMsg('⚠ No moves! Auto-shuffling...');
    setTimeout(doShuffle, 400);
  };

  const doShuffle = () => {
    if (isGameOver || isPathAnimating) return;
    setHintCells([]);
    setSelected(null);
    
    const vals: string[] = [];
    const pos: Point[] = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (board[r][c] !== null) {
          vals.push(board[r][c]!);
          pos.push({ r, c });
        }
      }
    }
    const shuffledVals = shuffle(vals);
    const newBoard = [...board.map(row => [...row])];
    pos.forEach((p, i) => {
      newBoard[p.r][p.c] = shuffledVals[i];
    });
    setBoard(newBoard);
    animateMsg('🔀 Board shuffled!');
  };

  const animateMsg = (text: string) => {
    setMsg('');
    setTimeout(() => setMsg(text), 10);
  };

  const checkWin = (currentPairs: number, currentBoard: (string | null)[][]) => {
    if (currentPairs === 0) {
      if (timerIntRef.current) clearInterval(timerIntRef.current);
      setIsGameOver(true);
      handleGameOverHook();
      return;
    }
    const cells: Point[] = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (currentBoard[r][c] !== null) cells.push({ r, c });
      }
    }
    
    let found = false;
    for (let i = 0; i < cells.length && !found; i++) {
      for (let j = i + 1; j < cells.length && !found; j++) {
        const a = cells[i];
        const b = cells[j];
        if (currentBoard[a.r][a.c] === currentBoard[b.r][b.c] && findPath(a.r, a.c, b.r, b.c, currentBoard)) {
          found = true;
        }
      }
    }
    
    if (!found) {
      animateMsg('⚠ No moves left! Shuffling...');
      setTimeout(doShuffle, 500);
    }
  };

  const getCellElement = (r: number, c: number) => {
      const boardEl = document.getElementById('board');
      if (!boardEl) return null;
      let maxR = Math.max(0, Math.min(ROWS - 1, r));
      let maxC = Math.max(0, Math.min(COLS - 1, c));
      const index = maxR * COLS + maxC;
      return boardEl.children[index] as HTMLElement;
  };

  const handleCellClick = (r: number, c: number) => {
    if (isPathAnimating || isGameOver || board[r][c] === null || !isPlaying) return;
    setHintCells([]);

    if (selected === null) {
      setSelected({ r, c });
    } else {
      if (selected.r === r && selected.c === c) {
        setSelected(null);
        return;
      }
      if (board[r][c] !== board[selected.r][selected.c]) {
        setSelected({ r, c });
        setCombo(1);
        animateMsg('✗ Not a match! Try again...');
        return;
      }

      const MathPath = findPath(selected.r, selected.c, r, c, board);
      if (!MathPath) {
        animateMsg('✗ No path! Try another pair.');
        return;
      }

      const a = selected;
      const b = { r, c };
      setSelected(null);
      setIsPathAnimating(true);

      const now = Date.now();
      let currentCombo = 1;
      if (now - lastMatchTimeRef.current < 2000) {
        currentCombo = Math.min(combo + 1, 5);
      }
      setCombo(currentCombo);
      lastMatchTimeRef.current = now;

      boardCompRef.current?.animatePath(MathPath, () => {
        const el = getCellElement(b.r, b.c);
        if (el) {
          spawnParticles(el);
          if (currentCombo > 1) spawnCombo(el, currentCombo);
        }

        const pts = 10 * currentCombo;
        setScore(s => s + pts);
        const newPairs = pairsLeft - 1;
        setPairsLeft(newPairs);
        
        setMatchedCells([{...a}, {...b}]);
        
        animateMsg(currentCombo > 1 ? `⚡ COMBO x${currentCombo}! +${pts} pts!` : `✔ Connected! +${pts} pts`);

        setTimeout(() => {
          setBoard(prevBoard => {
            const next = prevBoard.map(row => [...row]);
            next[a.r][a.c] = null;
            next[b.r][b.c] = null;
            checkWin(newPairs, next);
            return next;
          });
          setMatchedCells([]);
          setIsPathAnimating(false);
        }, 400); 
      });
    }
  };

  const expPct = totalPairsRef.current > 0 ? ((totalPairsRef.current - pairsLeft) / totalPairsRef.current) * 100 : 0;

  return (
    <>
      <div className="title-bar">
        <h1>⚡ PIKACHU CONNECT ⚡</h1>
      </div>

      <div className="wallet-info">
        {!walletAddress ? (
          <button onClick={connectWallet} className="connect-btn">Connect Wallet</button>
        ) : (
          <>
            <div style={{ color: '#fff', fontSize: '10px', marginBottom: '5px' }}>
              {walletAddress.slice(0, 6)}...{walletAddress.slice(-4)}
            </div>
            {!isPlaying && (
              <button onClick={handleStartGame} className="connect-btn" style={{ background: '#CC0000' }}>
                {feeContract ? 'Pay Start Fee & Play' : 'Play Game'}
              </button>
            )}
          </>
        )}
        {txStatus && <div style={{ color: 'orange', fontSize: '10px', marginTop: '5px' }}>{txStatus}</div>}
      </div>

      {isPlaying && (
        <>
          <HUD score={score} pairs={pairsLeft} timer={timerVal} combo={combo} />

          <div className="exp-wrap">
            <div className="exp-fill" style={{ width: `${expPct}%` }}></div>
          </div>

          <div className="btn-row">
            <button className="poke-btn btn-hint" onClick={doHint}>💡 HINT</button>
            <button className="poke-btn btn-shuffle" onClick={doShuffle}>🔀 SHUFFLE</button>
          </div>

          <div className="msg-bar" key={msg}>{msg}</div>

          <Board 
            ref={boardCompRef}
            board={board} 
            selected={selected} 
            hintCells={hintCells} 
            matchedCells={matchedCells}
            onCellClick={handleCellClick} 
          />
        </>
      )}

      {isGameOver && (
        <div className="overlay" onClick={(e) => {
            if ((e.target as HTMLElement).className.includes('overlay')) setIsGameOver(false);
        }}>
          <div className="modal">
            <span className="modal-icon">🏆</span>
            <h2>YOU WIN!</h2>
            <p>{`Score: ${score} pts\nTime: ${timerVal}s\nAll Pikachu are free!`}</p>
            <div style={{ margin: '12px 0' }}>
               <span className="pika-deco">⚡</span>{' '}
               <span className="pika-deco" style={{ animationDelay: '.2s' }}>⚡</span>{' '}
               <span className="pika-deco" style={{ animationDelay: '.4s' }}>⚡</span>
            </div>
            <button className="poke-btn btn-new" onClick={() => { setIsGameOver(false); setTxStatus(null); }} style={{ fontSize: '11px', padding: '12px 20px' }}>
              ▶ CLOSE
            </button>
          </div>
        </div>
      )}
    </>
  );
}
