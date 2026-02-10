"use client";

import { useEffect, useMemo, useState } from "react";
import { PLAYERS, ALIASES } from "@/data/milnerPlayers";

const TOTAL_TIME = 600;

const normalize = (str) =>
  str
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z\s]/g, "")
    .trim();

const getSurname = (name) => name.split(" ").slice(-1)[0];

export default function MilnerQuiz() {
  const normalizedPlayers = useMemo(
    () =>
      PLAYERS.map((name) => ({
        original: name,
        normalized: normalize(name),
      })),
    []
  );

  const answerSet = useMemo(
    () => new Set(normalizedPlayers.map((p) => p.normalized)),
    [normalizedPlayers]
  );

  const surnameMap = useMemo(() => {
    const map = {};
    normalizedPlayers.forEach((p) => {
      const surname = normalize(getSurname(p.original));
      if (!map[surname]) {
        map[surname] = p.normalized;
      } else {
        map[surname] = null; // ambiguous → disable
      }
    });
    return map;
  }, [normalizedPlayers]);

  const [input, setInput] = useState("");
  const [found, setFound] = useState(new Set());
  const [timeLeft, setTimeLeft] = useState(TOTAL_TIME);
  const [gameOver, setGameOver] = useState(false);
  const [bestScore, setBestScore] = useState(0);
  const [feedback, setFeedback] = useState(null);
  // feedback: "correct" | "wrong" | "duplicate"

  /* Load best score */
  useEffect(() => {
    const stored = localStorage.getItem("milnerBest");
    if (stored) setBestScore(Number(stored));
  }, []);

  /* Timer */
  useEffect(() => {
    if (gameOver) return;

    const timer = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(timer);
          setGameOver(true);
          return 0;
        }
        return t - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [gameOver]);

  /* Auto-clear feedback */
  useEffect(() => {
    if (!feedback) return;
    const timeout = setTimeout(() => setFeedback(null), 700);
    return () => clearTimeout(timeout);
  }, [feedback]);

  const resolveGuess = (guess) => {
    if (ALIASES[guess]) return ALIASES[guess];
    if (answerSet.has(guess)) return guess;
    if (surnameMap[guess]) return surnameMap[guess];
    return null;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (gameOver) return;

    const raw = normalize(input);
    if (!raw) return;

    const resolved = resolveGuess(raw);

    if (resolved && !found.has(resolved)) {
      setFound((prev) => new Set(prev).add(resolved));
      setFeedback("correct");
    } else if (resolved && found.has(resolved)) {
      setFeedback("duplicate");
    } else {
      setFeedback("wrong");
    }

    setInput("");
  };

  /* Save best score */
  useEffect(() => {
    if (gameOver && found.size > bestScore) {
      localStorage.setItem("milnerBest", found.size);
      setBestScore(found.size);
    }
  }, [gameOver, found, bestScore]);

  const missed = normalizedPlayers.filter(
    (p) => !found.has(p.normalized)
  );

  return (
    <div className="quiz">
      <h1>James Milner Premier League Teammates</h1>

      <div className="stats">
        <span>Score: {found.size} / {PLAYERS.length}</span>
        <span>
          Time: {Math.floor(timeLeft / 60)}:
          {String(timeLeft % 60).padStart(2, "0")}
        </span>
        <span>Best: {bestScore}</span>
      </div>

      {!gameOver && (
        <form onSubmit={handleSubmit}>
          <input
            autoFocus
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type a teammate…"
            className={`answer-input ${feedback ?? ""}`}
          />
        </form>
      )}

      {feedback === "correct" && <p className="feedback correct">Correct!</p>}
      {feedback === "wrong" && <p className="feedback wrong">Incorrect</p>}
      {feedback === "duplicate" && (
        <p className="feedback duplicate">Already guessed</p>
      )}

      {gameOver && (
        <>
          <h2>Time’s up!</h2>
          <p>
            You got {found.size} out of {PLAYERS.length}
          </p>

          <details>
            <summary>Show missed answers ({missed.length})</summary>
            <ul>
              {missed.map((p) => (
                <li key={p.original}>{p.original}</li>
              ))}
            </ul>
          </details>
        </>
      )}
    </div>
  );
}
