"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

const CANVAS_WIDTH = 420;
const CANVAS_HEIGHT = 560;
const GRAVITY = 1400;
const FLAP_VELOCITY = -420;
const PIPE_SPEED = 150;
const PIPE_GAP = 170;
const PIPE_WIDTH = 64;
const PIPE_SPACING = 230;
const BIRD_X = 110;
const BIRD_RADIUS = 15;
const GROUND_HEIGHT = 72;

type Pipe = {
	x: number;
	gapY: number;
	scored: boolean;
};

type GameState = {
	birdY: number;
	birdVelocity: number;
	pipes: Pipe[];
	score: number;
	status: "ready" | "playing" | "dead";
};

function createInitialState(): GameState {
	return {
		birdY: CANVAS_HEIGHT / 2,
		birdVelocity: 0,
		pipes: [],
		score: 0,
		status: "ready",
	};
}

function randomGapY() {
	const margin = 110;
	const usable = CANVAS_HEIGHT - GROUND_HEIGHT - margin * 2;
	return margin + Math.random() * usable;
}

function drawScene(context: CanvasRenderingContext2D, state: GameState) {
	const sky = context.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
	sky.addColorStop(0, "#7ecbe8");
	sky.addColorStop(1, "#cdeef7");
	context.fillStyle = sky;
	context.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

	context.fillStyle = "#3a9e4d";
	for (const pipe of state.pipes) {
		const gapTop = pipe.gapY - PIPE_GAP / 2;
		const gapBottom = pipe.gapY + PIPE_GAP / 2;
		context.fillRect(pipe.x, 0, PIPE_WIDTH, gapTop);
		context.fillRect(
			pipe.x,
			gapBottom,
			PIPE_WIDTH,
			CANVAS_HEIGHT - GROUND_HEIGHT - gapBottom,
		);
		context.fillStyle = "#2f8140";
		context.fillRect(pipe.x - 4, gapTop - 14, PIPE_WIDTH + 8, 14);
		context.fillRect(pipe.x - 4, gapBottom, PIPE_WIDTH + 8, 14);
		context.fillStyle = "#3a9e4d";
	}

	context.fillStyle = "#d9c27a";
	context.fillRect(
		0,
		CANVAS_HEIGHT - GROUND_HEIGHT,
		CANVAS_WIDTH,
		GROUND_HEIGHT,
	);
	context.fillStyle = "#8fbf5a";
	context.fillRect(0, CANVAS_HEIGHT - GROUND_HEIGHT, CANVAS_WIDTH, 10);

	const tilt = Math.max(-0.5, Math.min(0.9, state.birdVelocity / 600));
	context.save();
	context.translate(BIRD_X, state.birdY);
	context.rotate(tilt);
	context.fillStyle = "#f7c948";
	context.beginPath();
	context.ellipse(0, 0, BIRD_RADIUS + 3, BIRD_RADIUS, 0, 0, Math.PI * 2);
	context.fill();
	context.fillStyle = "#f2a541";
	context.beginPath();
	context.ellipse(-4, 4, 9, 6, 0.4, 0, Math.PI * 2);
	context.fill();
	context.fillStyle = "#ffffff";
	context.beginPath();
	context.arc(7, -5, 5, 0, Math.PI * 2);
	context.fill();
	context.fillStyle = "#1f2937";
	context.beginPath();
	context.arc(8, -5, 2.4, 0, Math.PI * 2);
	context.fill();
	context.fillStyle = "#e8833a";
	context.beginPath();
	context.moveTo(14, 0);
	context.lineTo(26, 3);
	context.lineTo(14, 8);
	context.closePath();
	context.fill();
	context.restore();

	context.fillStyle = "#1f2937";
	context.font = "bold 40px system-ui, sans-serif";
	context.textAlign = "center";
	context.fillText(String(state.score), CANVAS_WIDTH / 2, 64);
}

function stepGame(state: GameState, dt: number): GameState {
	if (state.status !== "playing") {
		return state;
	}

	const birdVelocity = state.birdVelocity + GRAVITY * dt;
	const birdY = state.birdY + birdVelocity * dt;

	let pipes = state.pipes
		.map((pipe) => ({ ...pipe, x: pipe.x - PIPE_SPEED * dt }))
		.filter((pipe) => pipe.x + PIPE_WIDTH > -20);

	const lastPipe = pipes[pipes.length - 1];
	if (!lastPipe || lastPipe.x < CANVAS_WIDTH - PIPE_SPACING) {
		pipes = [
			...pipes,
			{ x: CANVAS_WIDTH + 20, gapY: randomGapY(), scored: false },
		];
	}

	let score = state.score;
	pipes = pipes.map((pipe) => {
		if (!pipe.scored && pipe.x + PIPE_WIDTH < BIRD_X - BIRD_RADIUS) {
			score += 1;
			return { ...pipe, scored: true };
		}
		return pipe;
	});

	const hitGround = birdY + BIRD_RADIUS >= CANVAS_HEIGHT - GROUND_HEIGHT;
	const hitCeiling = birdY - BIRD_RADIUS <= 0;
	const hitPipe = pipes.some((pipe) => {
		const withinX =
			BIRD_X + BIRD_RADIUS > pipe.x &&
			BIRD_X - BIRD_RADIUS < pipe.x + PIPE_WIDTH;
		if (!withinX) {
			return false;
		}
		const gapTop = pipe.gapY - PIPE_GAP / 2;
		const gapBottom = pipe.gapY + PIPE_GAP / 2;
		return birdY - BIRD_RADIUS < gapTop || birdY + BIRD_RADIUS > gapBottom;
	});

	return {
		birdY: hitGround ? CANVAS_HEIGHT - GROUND_HEIGHT - BIRD_RADIUS : birdY,
		birdVelocity,
		pipes,
		score,
		status: hitGround || hitCeiling || hitPipe ? "dead" : "playing",
	};
}

export default function FlappyPage() {
	const canvasRef = useRef<HTMLCanvasElement | null>(null);
	const stateRef = useRef<GameState>(createInitialState());
	const [status, setStatus] = useState<GameState["status"]>("ready");
	const [score, setScore] = useState(0);
	const [bestScore, setBestScore] = useState(0);

	useEffect(() => {
		const canvas = canvasRef.current;
		const context = canvas?.getContext("2d");
		if (!canvas || !context) {
			return;
		}

		let frameId = 0;
		let lastTime = performance.now();

		const frame = (time: number) => {
			const dt = Math.min((time - lastTime) / 1000, 0.05);
			lastTime = time;

			const previous = stateRef.current;
			const next = stepGame(previous, dt);
			stateRef.current = next;

			if (next.status !== previous.status) {
				setStatus(next.status);
			}
			if (next.score !== previous.score) {
				setScore(next.score);
			}
			if (next.status === "dead" && previous.status === "playing") {
				setBestScore((best) => Math.max(best, next.score));
			}

			drawScene(context, next);
			frameId = requestAnimationFrame(frame);
		};

		frameId = requestAnimationFrame(frame);
		return () => cancelAnimationFrame(frameId);
	}, []);

	useEffect(() => {
		const flap = () => {
			const current = stateRef.current;
			if (current.status === "dead") {
				return;
			}
			stateRef.current = {
				...current,
				status: "playing",
				birdVelocity: FLAP_VELOCITY,
			};
			setStatus("playing");
		};

		const restart = () => {
			stateRef.current = createInitialState();
			setStatus("ready");
			setScore(0);
		};

		const onPointer = () => {
			if (stateRef.current.status === "dead") {
				restart();
				return;
			}
			flap();
		};

		const onKey = (event: KeyboardEvent) => {
			if (event.code !== "Space" && event.code !== "ArrowUp") {
				return;
			}
			event.preventDefault();
			onPointer();
		};

		const canvas = canvasRef.current;
		canvas?.addEventListener("pointerdown", onPointer);
		window.addEventListener("keydown", onKey);
		return () => {
			canvas?.removeEventListener("pointerdown", onPointer);
			window.removeEventListener("keydown", onKey);
		};
	}, []);

	return (
		<main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-900 p-6 text-slate-100">
			<h1 className="text-2xl font-semibold">Flappy Demo</h1>
			<p className="text-sm text-slate-400">
				Clique ou pressione espaço para voar
			</p>
			<div className="relative">
				<canvas
					ref={canvasRef}
					width={CANVAS_WIDTH}
					height={CANVAS_HEIGHT}
					className="cursor-pointer rounded-xl border border-slate-700 shadow-lg"
				/>
				{status !== "playing" ? (
					<div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-xl bg-slate-950/50 text-center">
						{status === "ready" ? (
							<p className="text-lg font-medium">Clique para começar</p>
						) : (
							<>
								<p className="text-lg font-medium">Game over</p>
								<p className="text-sm text-slate-300">
									Pontuação: {score} · Recorde: {bestScore}
								</p>
								<p className="text-sm text-slate-300">
									Clique para jogar de novo
								</p>
							</>
						)}
					</div>
				) : null}
			</div>
			<Link href="/" className="text-sm text-slate-400 underline">
				Voltar para o início
			</Link>
		</main>
	);
}
