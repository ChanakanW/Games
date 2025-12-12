import React, { useEffect, useMemo, useState } from "react";
import {
  Box,
  Button,
  Container,
  Grid,
  Paper,
  Typography,
  Chip,
  Stack,
  Divider,
  useTheme,
} from "@mui/material";

import "../pages/CSS/MathPuzzle.css";

type Op = "add" | "sub" | "mix";

type RoundDef = {
  id: number;
  op: Op;
  slots: number;
  pattern?: ("+" | "-")[];
};

const ROUNDS: RoundDef[] = [
  { id: 1, op: "add", slots: 2 },
  { id: 2, op: "add", slots: 3 },
  { id: 3, op: "add", slots: 4 },
  { id: 4, op: "sub", slots: 2 },
  { id: 5, op: "sub", slots: 3 },
  { id: 6, op: "sub", slots: 4 },
  { id: 7, op: "mix", slots: 5, pattern: ["+", "-", "+", "-", "+"] },
];

function getPoolForRound(roundIndex: number) {
  if (roundIndex <= 1) return Array.from({ length: 8 }, (_, i) => i + 1);
  if (roundIndex <= 3) return Array.from({ length: 10 }, (_, i) => i + 1);
  if (roundIndex <= 5) return Array.from({ length: 12 }, (_, i) => i + 1);
  return Array.from({ length: 15 }, (_, i) => i + 1);
}

function shuffle<T>(arr: T[]) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function pickUnique(pool: number[], count: number) {
  if (count <= pool.length) return shuffle(pool).slice(0, count);
  return Array.from({ length: count }, () => pool[Math.floor(Math.random() * pool.length)]);
}

function computeResult(nums: number[], round: RoundDef) {
  if (round.op === "add") return nums.reduce((a, b) => a + b, 0);
  if (round.op === "sub")
    return nums.reduce((acc, cur, idx) => (idx === 0 ? cur : acc - cur), 0);
  if (round.op === "mix") {
    const pattern = round.pattern ?? Array(nums.length - 1).fill("+");
    let res = nums[0];
    for (let i = 1; i < nums.length; i++) {
      const op = pattern[i - 1] ?? "+";
      res = op === "+" ? res + nums[i] : res - nums[i];
    }
    return res;
  }
  return 0;
}

type RoundResult = {
  roundId: number;
  solutionSet: number[];
  target: number;
  attemptNumbers?: number[];
  correct: boolean;
  timeLeftAtFinish: number;
};

export default function MathPuzzle() {
  const theme = useTheme();

  const [roundIdx, setRoundIdx] = useState(0);
  const [roundReady, setRoundReady] = useState(false); // *** FIX KEY BUG ***

  const [target, setTarget] = useState<number>(0);
  const [solutionSet, setSolutionSet] = useState<number[]>([]);
  const [slots, setSlots] = useState<Array<number | null>>([]);
  const [pool, setPool] = useState<number[]>([]);
  const [selectedBall, setSelectedBall] = useState<number | null>(null);
  const [timeLeft, setTimeLeft] = useState<number>(60);
  const [message, setMessage] = useState<string | null>(null);

  const [results, setResults] = useState<RoundResult[]>([]);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [finished, setFinished] = useState(false);

  // ---------------------------
  //      INIT EACH ROUND
  // ---------------------------
  useEffect(() => {
    initRound(roundIdx);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundIdx]);

  function initRound(idx: number) {
    const rd = ROUNDS[idx];
    if (!rd) return;

    setRoundReady(false);

    const dynPool = getPoolForRound(idx);
    let chosen = pickUnique(dynPool, rd.slots);
    let tgt = computeResult(chosen, rd);

    // ensure non-negative when subtraction exists
    const needNonNeg = rd.op === "sub" || (rd.op === "mix" && rd.pattern?.includes("-"));
    let tries = 0;
    while (needNonNeg && tgt < 0 && tries < 200) {
      chosen = pickUnique(dynPool, rd.slots);
      tgt = computeResult(chosen, rd);
      tries++;
    }

    setSolutionSet(chosen);
    setTarget(tgt);
    setSlots(Array(rd.slots).fill(null));
    setSelectedBall(null);
    setMessage(null);
    setPool(shuffle(dynPool));

    // Delay auto-check until everything is rendered
    setTimeout(() => setRoundReady(true), 80);
  }

  // ---------------------------
  //      TIMER
  // ---------------------------
  useEffect(() => {
    if (timeLeft <= 0) return;
    const t = setInterval(() => setTimeLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [timeLeft]);

  // ---------------------------
  //      AUTO CHECK (FIXED)
  // ---------------------------
  useEffect(() => {
    if (!roundReady) return; // 🔥 Prevent BUG: auto-check before ready
    autoCheck();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slots, roundReady]);

  function autoCheck() {
    const rd = ROUNDS[roundIdx];
    if (!rd) return;
    if (slots.some((s) => s === null)) return;

    const nums = slots.map((s) => s as number);
    const res = computeResult(nums, rd);

    if (res === target) {
      setMessage("ถูกต้อง! ไปด่านถัดไป 🎉");
      setCorrectCount((c) => c + 1);

      pushResult({
        roundId: rd.id,
        solutionSet,
        target,
        attemptNumbers: nums,
        correct: true,
        timeLeftAtFinish: timeLeft,
      });

      setTimeout(() => {
        setRoundIdx((r) => {
          const next = r + 1;
          if (next >= ROUNDS.length) {
            setFinished(true);
            return r;
          }
          return next;
        });
      }, 600);
    }
  }

  // ---------------------------
  //      MANUAL CHECK BUTTON
  // ---------------------------
  function checkAnswer() {
    if (!ROUNDS[roundIdx]) return;

    if (slots.some((s) => s === null)) {
      setMessage("กรุณาวางลูกบอลให้ครบทุกช่อง");
      return;
    }

    const nums = slots.map((s) => s as number);
    const res = computeResult(nums, ROUNDS[roundIdx]);

    if (res === target) {
      setMessage("ถูกต้อง! ไปด่านถัดไป 🎉");
      setCorrectCount((c) => c + 1);

      pushResult({
        roundId: ROUNDS[roundIdx].id,
        solutionSet,
        target,
        attemptNumbers: nums,
        correct: true,
        timeLeftAtFinish: timeLeft,
      });

      setTimeout(() => {
        setRoundIdx((r) => {
          const next = r + 1;
          if (next >= ROUNDS.length) {
            setFinished(true);
            return r;
          }
          return next;
        });
      }, 700);
    } else {
      setMessage("ผิด! หักเวลา 10 วินาที");
      setWrongCount((w) => w + 1);
      setTimeLeft((t) => Math.max(0, t - 10));

      pushResult({
        roundId: ROUNDS[roundIdx].id,
        solutionSet,
        target,
        attemptNumbers: nums,
        correct: false,
        timeLeftAtFinish: timeLeft,
      });

      // reset slots
      setSlots(Array(ROUNDS[roundIdx].slots).fill(null));
    }
  }

  function pushResult(r: RoundResult) {
    setResults((prev) => [...prev, r]);
  }

  // ---------------------------
  //      DRAG & DROP
  // ---------------------------
  function handlePoolDragStart(n: number, e: React.DragEvent<HTMLDivElement>) {
    e.dataTransfer.setData("application/json", JSON.stringify({ n, source: "pool" }));
    e.dataTransfer.effectAllowed = "move";
  }

  function handleSlotDragStart(slotIndex: number, val: number, e: React.DragEvent<HTMLDivElement>) {
    e.dataTransfer.setData("application/json", JSON.stringify({ n: val, source: "slot", index: slotIndex }));
  }

  function handleSlotDragOver(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
  }

  function handleSlotDrop(slotIndex: number, e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    const raw = e.dataTransfer.getData("application/json");

    if (!raw) return;
    const data = JSON.parse(raw);

    if (data.source === "pool") moveToSlot(data.n, slotIndex);
    else if (data.source === "slot") moveToSlot(data.n, slotIndex, data.index);
  }

  function handlePoolDragOver(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
  }

  function handlePoolDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    const raw = e.dataTransfer.getData("application/json");
    if (!raw) return;

    const data = JSON.parse(raw);
    if (data.source === "slot") removeFromSlot(data.index);
  }

  function moveToSlot(n: number, slotIdx: number, from?: number) {
    setSlots((prev) => {
      const next = [...prev];
      // remove duplicates
      for (let i = 0; i < next.length; i++) if (next[i] === n) next[i] = null;
      next[slotIdx] = n;
      return next;
    });
    setSelectedBall(null);
  }

  function removeFromSlot(slotIdx: number) {
    setSlots((prev) => {
      const next = [...prev];
      next[slotIdx] = null;
      return next;
    });
  }

  // ---------------------------
  //      SELECT BALL
  // ---------------------------
  function handleSelectBall(n: number) {
    setSelectedBall((s) => (s === n ? null : n));
  }

  function placeSelected(slotIdx: number) {
    if (selectedBall == null) return;
    moveToSlot(selectedBall, slotIdx);
  }

  function isUsed(n: number) {
    return slots.includes(n);
  }

  const headerText = useMemo(() => {
    const rd = ROUNDS[roundIdx];
    if (rd.op === "add") return `ด่าน ${rd.id} : บวก ${rd.slots} ตัว`;
    if (rd.op === "sub") return `ด่าน ${rd.id} : ลบ ${rd.slots} ตัว`;
    return `ด่าน ${rd.id} : ผสม (+/-) จำนวน ${rd.slots}`;
  }, [roundIdx]);

  function resetGame() {
    setRoundIdx(0);
    setResults([]);
    setCorrectCount(0);
    setWrongCount(0);
    setFinished(false);
    setTimeLeft(60);
  }

  // ---------------------------
  //         SUMMARY VIEW
  // ---------------------------
  if (finished) {
    return (
      <Container maxWidth="md" sx={{ py: 3 }}>
        <Paper sx={{ p: 3 }}>
          <Typography variant="h4" fontWeight={800} gutterBottom>
            สรุปผลการเล่น
          </Typography>

          <Stack direction="row" spacing={2} sx={{ mb: 2 }}>
            <Chip label={`ผ่านทั้งหมด ${results.length} ด่าน`} color="primary" />
            <Chip label={`ถูก: ${correctCount}`} color="success" />
            <Chip label={`ผิด: ${wrongCount}`} color="error" />
            <Chip label={`เวลาที่เหลือ: ${timeLeft}s`} />
          </Stack>

          <Divider sx={{ my: 2 }} />

          <Typography variant="h6">รายละเอียดแต่ละด่าน</Typography>

          <Stack spacing={1} sx={{ mt: 1 }}>
            {results.map((r, i) => (
              <Paper key={i} sx={{ p: 2 }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center">
                  <Box>
                    <Typography sx={{ fontWeight: 700 }}>ด่าน {r.roundId}</Typography>
                    <Typography>Target: {r.target}</Typography>
                    <Typography>เฉลย: {r.solutionSet.join(", ")}</Typography>
                    <Typography>ผู้เล่นวาง: {r.attemptNumbers?.join(", ")}</Typography>
                  </Box>

                  <Box textAlign="right">
                    <Typography color={r.correct ? "green" : "error"} sx={{ fontWeight: 700 }}>
                      {r.correct ? "✔ สำเร็จ" : "✖ ไม่สำเร็จ"}
                    </Typography>
                    <Typography variant="caption">เวลาเหลือ {r.timeLeftAtFinish}s</Typography>
                  </Box>
                </Stack>
              </Paper>
            ))}
          </Stack>

          <Stack direction="row" spacing={2} sx={{ mt: 3 }}>
            <Button variant="contained" onClick={resetGame}>
              เล่นใหม่
            </Button>
            <Button variant="outlined" onClick={() => window.location.reload()}>
              กลับหน้าหลัก
            </Button>
          </Stack>
        </Paper>
      </Container>
    );
  }

  // ---------------------------
  //           GAME UI
  // ---------------------------
  return (
    <Container maxWidth="md" sx={{ py: 3 }}>
      <Paper sx={{ p: 3 }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center" mb={2}>
          <Typography variant="h5" fontWeight={800}>
          </Typography>
          <Chip label={`Time: ${timeLeft}s`} color="primary" />
        </Stack>

        {/* <Typography variant="subtitle1" sx={{ mb: 1 }}>
          {headerText}
        </Typography> */}

        <Box className="eq-row" sx={{ mb: 3 }}>
          {slots.map((val, i) => (
            <React.Fragment key={i}>
              <Box
                className={`slot-box ${val != null ? "slot-filled" : ""}`}
                onClick={() => placeSelected(i)}
                onDragOver={handleSlotDragOver}
                onDrop={(e) => handleSlotDrop(i, e)}
              >
                {val != null ? (
                  <div
                    className={`ball in-slot ball-${val}`}
                    draggable
                    onDragStart={(e) => handleSlotDragStart(i, val, e)}
                    onClick={(e) => {
                      e.stopPropagation();
                      removeFromSlot(i);
                    }}
                  >
                    {val}
                  </div>
                ) : (
                  <div className="slot-hint">วางที่นี่</div>
                )}
              </Box>

              {i < slots.length - 1 && (
                <Box className="op-sign">
                  {ROUNDS[roundIdx].op === "add"
                    ? "+"
                    : ROUNDS[roundIdx].op === "sub"
                    ? "-"
                    : ROUNDS[roundIdx].pattern?.[i] ?? "+"}
                </Box>
              )}
            </React.Fragment>
          ))}

          <Box className="equals">=</Box>
          <Box className="target">{target}</Box>
        </Box>

        <Typography variant="subtitle2">ลูกบอล</Typography>

        <Box onDragOver={handlePoolDragOver} onDrop={handlePoolDrop} sx={{ mb: 2 }}>
          <Grid container spacing={1}>
            {pool.map((n) => (
              <Grid item key={n}>
                <div
                  className={`pool-ball ball-${n} ${
                    selectedBall === n ? "selected" : ""
                  } ${isUsed(n) ? "used" : ""}`}
                  draggable
                  onDragStart={(e) => handlePoolDragStart(n, e)}
                  onClick={() => handleSelectBall(n)}
                >
                  {n}
                </div>
              </Grid>
            ))}
          </Grid>
        </Box>

        <Stack direction="row" spacing={2} justifyContent="center" sx={{ mb: 1 }}>
          <Button variant="contained" color="success" onClick={checkAnswer}>
            ตรวจคำตอบ
          </Button>

          {/* <Button
            variant="outlined"
            onClick={() => {
              initRound(roundIdx);
              setTimeLeft(60);
            }}
          >
            รีเซ็ตด่าน
          </Button> */}
                  {/*
          <Button
            variant="text"
            onClick={() => setRoundIdx((r) => Math.max(0, r - 1))}
          >
            ย้อนกลับ
          </Button> */}
        </Stack>

        {message && (
          <Typography
            align="center"
            sx={{
              mt: 1,
              fontWeight: 700,
              color: message.includes("ถูก") ? "green" : "error.main",
            }}
          >
            {message}
          </Typography>
        )}

        {/* <Typography variant="caption" sx={{ mt: 1, display: "block", color: "text.secondary" }}>
          ด่าน {roundIdx + 1} / {ROUNDS.length} • ตัวอย่างคำตอบ: {solutionSet.join(", ")}
        </Typography> */}
      </Paper>
    </Container>
  );
}
