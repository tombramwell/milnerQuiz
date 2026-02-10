"use client";

import { useEffect, useMemo, useState } from "react";
import { PLAYERS, ALIASES } from "@/data/milnerPlayers";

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
        map[surname] = null; // ambiguous → disable surname
      }
    });
    return map;
  }, [normalizedPlayers]);

  const [input, setInput] = useState("");
  const [found, setFound] = useState(new Set());
  const [gameOver, setGameOver] = useState(false);
  const [bestScore, setBestScore] = useState(0);
  const [feedback, setFeedback] = useState(null);
  // feedback: "correct" | "wrong" | "duplicate"

  /* Load best score */
  useEffect(() => {
    const stored = localStorage.getItem("milnerBest");
    if (stored) setBestScore(Number(stored));
  }, []);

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

  const handleGiveUp = () => {
    setGameOver(true);
    setFeedback(null);
  };

  /* Save best score on finish */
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
      <h1>The Nicky Apples quest for 150</h1>

      <div className="stats">
        <span>Score: {found.size} / {PLAYERS.length}</span>
        <span>Best: {bestScore}</span>
      </div>

      {!gameOver && (
        <>
          <form onSubmit={handleSubmit}>
            <input
              autoFocus
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type a teammate…"
              className={`answer-input ${feedback ?? ""}`}
            />
          </form>

          <button
            onClick={handleGiveUp}
            className="give-up"
            type="button"
            style={{marginTop: "1rem"}}
          >
            Give Up
          </button>
        </>
      )}

      {feedback === "correct" && <p className="feedback correct">Correct!</p>}
      {feedback === "wrong" && <p className="feedback wrong">Incorrect</p>}
      {feedback === "duplicate" && (
        <p className="feedback duplicate">Already guessed</p>
      )}

      {gameOver && (
        <>
          <h2>Game over</h2>
          <p>
            You got {found.size} out of {PLAYERS.length}
          </p>

          <details open>
            <summary>Missed answers ({missed.length})</summary>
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
