import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "../pages/CSS/MatchingGames.css";
import MathPuzzle from "./MathPuzzle";


type Card = {
  uid: string;
  icon: string;
  matched: boolean;
  flipped: boolean;
};

const LEVELS = [
  { pairs: 3, previewMs: 5_000 },
  { pairs: 10, previewMs: 8_000 },
  { pairs: 15, previewMs: 10_000 },
];

const ICON_POOL = [
  "🐶", "🐱", "🦊", "🐻", "🐼", "🐨", "🐯", "🦁", "🐮", "🐷",
  "🐵", "🐸", "🐙", "🦄", "🐝", "🐞", "🐢", "🐬", "🐳", "🐔",
  "🍎", "🍌", "🍇", "🍓", "🍑", "🍍", "🥝", "🍉", "🍒", "🍋",
];

const shuffle = <T,>(arr: T[]) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const makeDeck = (pairs: number): Card[] => {
  const icons = shuffle(ICON_POOL).slice(0, pairs);
  const deck: Card[] = [];
  icons.forEach((icon, idx) => {
    deck.push({ uid: `${idx}-a`, icon, matched: false, flipped: true });
    deck.push({ uid: `${idx}-b`, icon, matched: false, flipped: true });
  });
  return shuffle(deck);
};

export default function MatchingGames(): JSX.Element {
  const [levelIndex, setLevelIndex] = useState(0);
  const { pairs, previewMs } = LEVELS[levelIndex];

  const [cards, setCards] = useState<Card[]>(() => makeDeck(LEVELS[0].pairs));
  const [previewing, setPreviewing] = useState(true);
  const [countdown, setCountdown] = useState(Math.ceil(previewMs / 1000));
  const [openIdxs, setOpenIdxs] = useState<number[]>([]);
  const [disableClicks, setDisableClicks] = useState(true);

  const [missCount, setMissCount] = useState(0);
  const [startTs, setStartTs] = useState<number | null>(null);
  const [finishTs, setFinishTs] = useState<number | null>(null);
  const [levelStats, setLevelStats] = useState<Array<{ level: number; elapsed: number; miss: number }>>(
    []
  );
  const [showResults, setShowResults] = useState(false);

  const columns = pairs === 3 ? 3 : 5;

  const startCurrentLevel = (idx: number) => {
    const lvl = LEVELS[idx];
    const deck = makeDeck(lvl.pairs);
    setCards(deck);
    setPreviewing(true);
    setCountdown(Math.ceil(lvl.previewMs / 1000));
    setOpenIdxs([]);
    setDisableClicks(true);
    setMissCount(0);
    setStartTs(null);
    setFinishTs(null);

    const step = 1000;
    let remaining = lvl.previewMs;
    const iv = setInterval(() => {
      remaining -= step;
      setCountdown(Math.max(0, Math.ceil(remaining / 1000)));
    }, step);

    const t = setTimeout(() => {
      clearInterval(iv);
      setCards(prev => prev.map(c => ({ ...c, flipped: false })));
      setPreviewing(false);
      setDisableClicks(false);
      setStartTs(Date.now());
    }, lvl.previewMs);

    return () => {
      clearInterval(iv);
      clearTimeout(t);
    };
  };

  useEffect(() => {
    startCurrentLevel(0);
  }, []);

  const proceedNext = () => {
    if (levelIndex < LEVELS.length - 1) {
      setTimeout(() => {
        setLevelIndex(i => {
          const next = i + 1;
          startCurrentLevel(next);
          return next;
        });
      }, 900);
    } else {
      setShowResults(true);
    }
  };

  const handleClick = (idx: number) => {
    if (disableClicks) return;
    const c = cards[idx];
    if (!c || c.flipped || c.matched) return;

    setCards(prev => {
      const copy = [...prev];
      copy[idx] = { ...copy[idx], flipped: true };
      return copy;
    });

    setOpenIdxs(prev => {
      const next = [...prev, idx];
      if (next.length === 2) {
        setDisableClicks(true);
        const [i1, i2] = next;

        const updated = (() => {
          const arr = [...cards];
          arr[i1] = { ...arr[i1], flipped: true };
          arr[i2] = { ...arr[i2], flipped: true };
          return arr;
        })();

        if (updated[i1].icon === updated[i2].icon) {
          setTimeout(() => {
            setCards(prevCards =>
              prevCards.map((cc, j) => (j === i1 || j === i2 ? { ...cc, matched: true } : cc))
            );
            setOpenIdxs([]);
            setDisableClicks(false);
          }, 350);
        } else {
          setMissCount(m => m + 1);
          setTimeout(() => {
            setCards(prevCards =>
              prevCards.map((cc, j) => (j === i1 || j === i2 ? { ...cc, flipped: false } : cc))
            );
            setOpenIdxs([]);
            setDisableClicks(false);
          }, 800);
        }
      }
      return next.slice(-2);
    });
  };

  useEffect(() => {
    if (cards.length > 0 && cards.every(c => c.matched)) {
      if (!finishTs) setFinishTs(Date.now());
      setDisableClicks(true);

      if (startTs) {
        const elapsed = (Date.now() - startTs) / 1000;
        setLevelStats(prev => [...prev, { level: levelIndex + 1, elapsed, miss: missCount }]);
      } else {
        setLevelStats(prev => [...prev, { level: levelIndex + 1, elapsed: 0, miss: missCount }]);
      }

      proceedNext();
    }
  }, [cards]);

  const totalElapsed = levelStats.reduce((s, l) => s + l.elapsed, 0);
  const totalMiss = levelStats.reduce((s, l) => s + l.miss, 0);
  const totalPairsMatched = LEVELS.reduce((s, l) => s + l.pairs, 0);
  const processingSpeedPairsPerSec = totalElapsed > 0 ? totalPairsMatched / totalElapsed : 0;
  const processingSpeedCardsPerSec = processingSpeedPairsPerSec * 2;

  const restartAll = () => {
    setLevelStats([]);
    setShowResults(false);
    setLevelIndex(0);
    startCurrentLevel(0);
  };
  const navigate = useNavigate();

  if (showResults) {
    return (
      <div className="results-container">
        <div className="results-box">
          <h2></h2>
          <div className="results-time">
            <div>Time</div>
            <div>{totalElapsed.toFixed(0)}s</div>
          </div>
          <div className="results-speed">
            <div>Processing speed</div>
            <div><strong>{processingSpeedPairsPerSec.toFixed(3)}</strong> คู่/วินาที</div>
            <div>({processingSpeedCardsPerSec.toFixed(3)} ใบ/วินาที)</div>
          </div>
          <div className="results-miss">
            <div><strong>จำนวนครั้งที่เปิดผิดทั้งหมด:</strong> {totalMiss} ครั้ง</div>
          </div>
        </div>

        <div className="level-stats">
          {levelStats.map(ls => (
            <div key={ls.level} className="level-box">
              <div>ด่าน {ls.level}</div>
              <div>เวลา: {ls.elapsed.toFixed(1)} วินาที</div>
              <div>เปิดผิด: {ls.miss} ครั้ง</div>
            </div>
          ))}
        </div>

        <div className="results-buttons">
          <button onClick={restartAll}>เล่นใหม่</button>
          <button onClick={() => navigate("/MathPuzzle")}>เกมถัดไป</button>
        </div>
      </div>
    );
  }

  return (
    <div className="game-container">
      <div className="header-row">
        <h2>เกมจับคู่ภาพ</h2>
        <div className="header-info">
          <div>ระดับตอนนี้: <strong>{levelIndex + 1}</strong> / {LEVELS.length}</div>
          <div>คู่ในด่าน: <strong>{pairs}</strong></div>
          <div className="preview-box">
            {previewing ? <div>Preview: {countdown}s</div> : <div></div>}
          </div>
        </div>
      </div>

      <div className="board-wrapper">
        <div className="board" style={{ gridTemplateColumns: `repeat(${columns}, 1fr)` }}>
          {cards.map((c, i) => {
            const isFace = c.flipped || c.matched;
            const flipDeg = isFace ? 0 : 180;
            const matchedShadow = c.matched ? "0 6px 14px rgba(0,0,0,0.12)" : undefined;

            return (
              <div key={c.uid} className="card-wrap">
                <div
                  role="button"
                  className="card"
                  onClick={() => handleClick(i)}
                  style={{ boxShadow: matchedShadow, transformStyle: "preserve-3d" as const }}
                >
                  <div className="face front" style={{ transform: `rotateY(${flipDeg}deg)`, zIndex: isFace ? 2 : 1 }}>
                    <span>{c.icon}</span>
                  </div>
                  <div className="face back" style={{ transform: `rotateY(${flipDeg + 180}deg)` }}>
                    <span>?</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
