// ============================================================================
// AI Proctoring System
// ============================================================================
// HONEST SCOPE — read this before wiring this into a real exam:
//
// This can only monitor what happens INSIDE the browser tab/window. No
// client-side JavaScript — this code included — can:
//   - Lock or take over the student's entire desktop
//   - Block Alt+Tab, other running applications, or a second device
//   - Guarantee cheating is impossible
//
// What it DOES do, honestly:
//   - Requires a working camera before the test is allowed to start
//   - Keeps the camera on and running face-presence checks throughout
//   - Flags: no face visible, more than one face visible, and sustained
//     "looking away" (the face drifting far from center for several checks
//     in a row)
//   - Flags leaving fullscreen, switching tabs/apps (visibilitychange),
//     losing window focus, and copy/paste/right-click attempts
//   - Produces a timestamped violation log + a simple 0-100 "trust score"
//     for the teacher to review — this is a deterrent + audit trail, not a
//     cheating-proof lockdown.
//
// SETUP REQUIRED:
//   npm install face-api.js
// Download the "tiny_face_detector" model weight files from:
//   https://github.com/justadudewhohacks/face-api.js/tree/master/weights
// and place them in your app's /public/models folder (so they're served at
// e.g. http://localhost:5173/models/tiny_face_detector_model-weights_manifest.json).
// Point MODEL_URL below at that folder.
// ============================================================================

import { useRef, useState, useEffect, useCallback } from 'react';
import * as faceapi from 'face-api.js';

const MODEL_URL = '/models';

// How much a violation costs, out of a starting trust score of 100.
const VIOLATION_WEIGHTS = {
  no_face: 4,
  prolonged_absence: 12,
  multiple_faces: 15,
  looking_away: 3,
  erratic_movement: 6,
  camera_distance_change: 5,
  tab_hidden: 10,
  window_blur: 8,
  copy_attempt: 10,
  paste_attempt: 10,
  right_click: 2,
  fullscreen_exit: 12,
  camera_lost: 20,
  repeated_suspicious_behavior: 15
};

const VIOLATION_LABELS = {
  no_face: 'No face detected in frame',
  prolonged_absence: 'Face absent from frame for a sustained period',
  multiple_faces: 'Multiple faces detected',
  looking_away: 'Looking away from screen for a sustained period',
  erratic_movement: 'Erratic head/body movement detected',
  camera_distance_change: 'Sudden change in distance from the camera',
  tab_hidden: 'Switched tab / minimized window',
  window_blur: 'Window lost focus',
  copy_attempt: 'Attempted to copy text',
  paste_attempt: 'Attempted to paste text',
  right_click: 'Attempted right-click / context menu',
  fullscreen_exit: 'Exited fullscreen mode',
  camera_lost: 'Camera feed was lost or stopped',
  repeated_suspicious_behavior: 'Multiple suspicious behaviors flagged in a short window'
};

// How many consecutive off-center detections count as "looking away".
const LOOK_AWAY_STREAK_THRESHOLD = 3;
// Fraction of frame width/height the face-box center can drift before it
// counts as "off center" for one check (checked on both axes now, so
// looking down at a phone in the lap is caught, not just turning sideways).
const LOOK_AWAY_DRIFT_RATIO = 0.20;
// How many consecutive no-face ticks before it escalates from a plain
// "no_face" ping into a heavier "prolonged_absence" flag.
const NO_FACE_ESCALATE_TICKS = 3;
// Frame-to-frame face-center jump (as a fraction of frame width) that counts
// as one "jerky" movement tick; several in a row = erratic movement.
const JITTER_JUMP_RATIO = 0.16;
const JITTER_STREAK_THRESHOLD = 3;
// Frame-to-frame change in face-box width (fraction of frame width) that
// signals the student suddenly got much closer/further from the camera.
const DISTANCE_CHANGE_RATIO = 0.30;
// A burst of 3+ violations within this window gets its own escalated flag.
const BURST_WINDOW_MS = 45000;
const BURST_COUNT_THRESHOLD = 3;

// Violation types serious enough to warrant capturing a still frame as
// evidence for the teacher's review — not every minor blip, just the ones
// where "what did the camera actually see" matters most.
const SEVERE_TYPES = new Set(['multiple_faces', 'prolonged_absence', 'camera_lost', 'repeated_suspicious_behavior']);
const SNAPSHOT_WIDTH = 160;
const SNAPSHOT_HEIGHT = 120;

const DETECTION_INTERVAL_MS = 900;

let modelsLoadedPromise = null;
function loadModelsOnce() {
  if (!modelsLoadedPromise) {
    modelsLoadedPromise = faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL);
  }
  return modelsLoadedPromise;
}

/**
 * Central proctoring hook. Wire it up like:
 *
 *   const proctor = useProctoring({ enabled: isAttempting });
 *   <video ref={proctor.videoRef} ... />
 *
 * Call proctor.requestCamera() before allowing the test to start, and check
 * proctor.cameraReady before unlocking the "Start Test" button.
 */
export function useProctoring({ enabled }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const detectionTimerRef = useRef(null);
  const canvasRef = useRef(null); // offscreen canvas used only for snapshot capture

  const noFaceStreakRef = useRef(0);
  const multiFaceStreakRef = useRef(0);
  const lookAwayStreakRef = useRef(0);
  const jitterStreakRef = useRef(0);
  const prevBoxRef = useRef(null);
  const recentViolationTimesRef = useRef([]);

  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState(null);
  const [modelsReady, setModelsReady] = useState(false);
  const [violations, setViolations] = useState([]);
  const [liveStatus, setLiveStatus] = useState('idle'); // idle | ok | no_face | multiple_faces | looking_away | erratic_movement

  // Grabs a small JPEG still from the current video frame — used as visual
  // evidence attached to severe violations so a teacher can actually see
  // what triggered the flag instead of just reading a label.
  const captureSnapshot = useCallback(() => {
    const video = videoRef.current;
    if (!video || video.readyState < 2) return null;
    if (!canvasRef.current) canvasRef.current = document.createElement('canvas');
    const canvas = canvasRef.current;
    canvas.width = SNAPSHOT_WIDTH;
    canvas.height = SNAPSHOT_HEIGHT;
    const ctx = canvas.getContext('2d');
    try {
      ctx.drawImage(video, 0, 0, SNAPSHOT_WIDTH, SNAPSHOT_HEIGHT);
      return canvas.toDataURL('image/jpeg', 0.6);
    } catch {
      return null;
    }
  }, []);

  const logViolation = useCallback((type, detail) => {
    setViolations((prev) => [...prev, {
      type,
      detail: detail || VIOLATION_LABELS[type],
      timestamp: Date.now(),
      snapshot: SEVERE_TYPES.has(type) ? captureSnapshot() : null
    }]);
  }, [captureSnapshot]);

  // Every real-time detection flag goes through here instead of straight to
  // logViolation, so we can also notice "3 flags in under a minute" and
  // raise that as its own, heavier violation — a single odd moment isn't
  // suspicious, a cluster of them is.
  const flag = useCallback((type, detail) => {
    logViolation(type, detail);
    const now = Date.now();
    const recent = recentViolationTimesRef.current.filter((t) => now - t < BURST_WINDOW_MS);
    recent.push(now);
    if (recent.length >= BURST_COUNT_THRESHOLD) {
      logViolation('repeated_suspicious_behavior');
      recentViolationTimesRef.current = [];
    } else {
      recentViolationTimesRef.current = recent;
    }
  }, [logViolation]);

  const requestCamera = useCallback(async () => {
    setCameraError(null);
    try {
      await loadModelsOnce();
      setModelsReady(true);
    } catch (err) {
      // Face-detection model failed to load — camera can still act as a
      // basic presence check, so don't hard-block on this alone.
      console.warn('Proctoring: face-api models failed to load.', err);
      setModelsReady(false);
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 320, height: 240 }, audio: false });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraReady(true);
      return true;
    } catch (err) {
      setCameraReady(false);
      setCameraError(
        err?.name === 'NotAllowedError'
          ? 'Camera permission was denied. You must allow camera access to start this test.'
          : err?.name === 'NotFoundError'
            ? 'No camera was found on this device. A working camera is required to start this test.'
            : 'Could not access the camera. Please check your device and permissions.'
      );
      return false;
    }
  }, []);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraReady(false);
  }, []);

  // Face-presence + movement detection loop. Runs on a state machine per
  // tick rather than logging raw detections directly, so brief blips don't
  // spam the log and sustained problems escalate instead of repeating.
  useEffect(() => {
    if (!enabled || !cameraReady || !modelsReady) return undefined;

    detectionTimerRef.current = setInterval(async () => {
      const video = videoRef.current;
      if (!video || video.readyState < 2) return;

      const track = streamRef.current?.getVideoTracks?.()[0];
      if (!track || track.readyState === 'ended') {
        flag('camera_lost');
        setLiveStatus('no_face');
        return;
      }

      try {
        const detections = await faceapi.detectAllFaces(video, new faceapi.TinyFaceDetectorOptions({ inputSize: 224 }));

        // --- No face in frame ---
        if (detections.length === 0) {
          noFaceStreakRef.current += 1;
          multiFaceStreakRef.current = 0;
          lookAwayStreakRef.current = 0;
          jitterStreakRef.current = 0;
          prevBoxRef.current = null;
          setLiveStatus('no_face');
          if (noFaceStreakRef.current === 1) {
            flag('no_face');
          } else if (noFaceStreakRef.current === NO_FACE_ESCALATE_TICKS) {
            flag('prolonged_absence');
          }
          return;
        }
        noFaceStreakRef.current = 0;

        // --- More than one face in frame ---
        if (detections.length > 1) {
          multiFaceStreakRef.current += 1;
          lookAwayStreakRef.current = 0;
          jitterStreakRef.current = 0;
          prevBoxRef.current = null;
          setLiveStatus('multiple_faces');
          if (multiFaceStreakRef.current === 1) flag('multiple_faces');
          return;
        }
        multiFaceStreakRef.current = 0;

        // --- Exactly one face — check where it's looking and how it's moving ---
        const box = detections[0].box;
        const frameW = video.videoWidth;
        const frameH = video.videoHeight;
        const faceCenterX = box.x + box.width / 2;
        const faceCenterY = box.y + box.height / 2;
        const driftX = Math.abs(faceCenterX - frameW / 2) / frameW;
        const driftY = Math.abs(faceCenterY - frameH / 2) / frameH;
        let tickStatus = 'ok';

        if (driftX > LOOK_AWAY_DRIFT_RATIO || driftY > LOOK_AWAY_DRIFT_RATIO) {
          lookAwayStreakRef.current += 1;
          if (lookAwayStreakRef.current >= LOOK_AWAY_STREAK_THRESHOLD) {
            flag('looking_away');
            lookAwayStreakRef.current = 0;
            tickStatus = 'looking_away';
          }
        } else {
          lookAwayStreakRef.current = 0;
        }

        // Frame-to-frame jitter (sudden head/body jumps) and distance change
        // (leaning in/out, handing the device to someone else) — both need
        // a previous frame to compare against.
        if (prevBoxRef.current) {
          const prev = prevBoxRef.current;
          const prevCenterX = prev.x + prev.width / 2;
          const prevCenterY = prev.y + prev.height / 2;
          const jump = Math.hypot(faceCenterX - prevCenterX, faceCenterY - prevCenterY) / frameW;
          const widthChange = Math.abs(box.width - prev.width) / frameW;

          if (jump > JITTER_JUMP_RATIO) {
            jitterStreakRef.current += 1;
            if (jitterStreakRef.current >= JITTER_STREAK_THRESHOLD) {
              flag('erratic_movement');
              jitterStreakRef.current = 0;
              tickStatus = 'erratic_movement';
            }
          } else {
            jitterStreakRef.current = 0;
          }

          if (widthChange > DISTANCE_CHANGE_RATIO) {
            flag('camera_distance_change');
            tickStatus = 'erratic_movement';
          }
        }

        prevBoxRef.current = box;
        setLiveStatus(tickStatus);
      } catch (err) {
        // Detection hiccup (e.g. a dropped frame) — don't treat as a violation.
        console.warn('Proctoring: face detection error', err);
      }
    }, DETECTION_INTERVAL_MS);

    return () => clearInterval(detectionTimerRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, cameraReady, modelsReady, flag]);

  // Tab/window focus + copy-paste-rightclick guard.
  useEffect(() => {
    if (!enabled) return undefined;

    const onVisibility = () => { if (document.hidden) logViolation('tab_hidden'); };
    const onBlur = () => logViolation('window_blur');
    const onCopy = (e) => { e.preventDefault(); logViolation('copy_attempt'); };
    const onPaste = (e) => { e.preventDefault(); logViolation('paste_attempt'); };
    const onContextMenu = (e) => { e.preventDefault(); logViolation('right_click'); };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    document.addEventListener('copy', onCopy);
    document.addEventListener('paste', onPaste);
    document.addEventListener('contextmenu', onContextMenu);

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('copy', onCopy);
      document.removeEventListener('paste', onPaste);
      document.removeEventListener('contextmenu', onContextMenu);
    };
  }, [enabled, logViolation]);

  useEffect(() => () => stopCamera(), [stopCamera]);

  const trustScore = Math.max(0, 100 - violations.reduce((sum, v) => sum + (VIOLATION_WEIGHTS[v.type] || 5), 0));

  return {
    videoRef,
    requestCamera,
    stopCamera,
    cameraReady,
    cameraError,
    modelsReady,
    liveStatus,
    violations,
    logViolation,
    captureSnapshot,
    trustScore,
    violationLabels: VIOLATION_LABELS
  };
}

// Fullscreen guard. Note the honest limit: fullscreen only covers the
// browser window and the student can always exit with Esc; this hook just
// detects and logs that.
//
// IMPORTANT: this targets document.documentElement (the whole page), not a
// ref to some inner component's div. Requesting fullscreen on a ref that
// belongs to a conditionally-rendered element is a common bug — if that
// element hasn't mounted yet at the moment you call enterFullscreen() (e.g.
// you just flipped the state that renders it, in the same click handler),
// the ref is still null and the request silently does nothing, so the
// camera turns on but the screen never expands. Targeting documentElement
// sidesteps that entirely since it always exists.
export function useFullscreenGuard({ enabled, onExit } = {}) {
  const enterFullscreen = useCallback(() => {
    const el = document.documentElement;
    if (el?.requestFullscreen) {
      el.requestFullscreen().catch((err) => {
        console.warn('Proctoring: fullscreen request was blocked or failed.', err);
      });
    }
  }, []);

  const exitFullscreen = useCallback(() => {
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;
    const handler = () => {
      if (!document.fullscreenElement) onExit?.();
    };
    document.addEventListener('fullscreenchange', handler);
    return () => document.removeEventListener('fullscreenchange', handler);
  }, [enabled, onExit]);

  return { enterFullscreen, exitFullscreen };
}

// Small, transparent camera + status strip — shown to the student so
// monitoring is visible, not covert (better ethics, and it also reassures
// honest students that the system is working).
export function ProctoringStatusBar({ videoRef, liveStatus, violations, trustScore }) {
  const statusText = {
    idle: 'Starting…', ok: 'Monitoring — all clear',
    no_face: '⚠ No face detected', multiple_faces: '⚠ Multiple people detected',
    looking_away: '⚠ Looking away from screen', erratic_movement: '⚠ Unusual movement detected'
  }[liveStatus] || 'Monitoring';

  const statusColor = liveStatus === 'ok' || liveStatus === 'idle'
    ? 'text-emerald-300 border-emerald-800 bg-emerald-950/30'
    : 'text-amber-300 border-amber-800 bg-amber-950/30';

  return (
    <div className="flex items-center gap-3 bg-slate-950 border border-slate-800 rounded-lg p-2">
      <video ref={videoRef} muted playsInline className="w-16 h-12 rounded object-cover bg-black flex-shrink-0" />
      <div className="flex-1 min-w-0">
        <span className={`inline-block text-xs font-semibold px-2 py-1 rounded border ${statusColor}`}>{statusText}</span>
      </div>
      <div className="text-right flex-shrink-0">
        <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wide">Trust Score</p>
        <p className={`text-sm font-black ${trustScore >= 80 ? 'text-emerald-300' : trustScore >= 50 ? 'text-amber-300' : 'text-red-300'}`}>{trustScore}</p>
      </div>
      <div className="text-right flex-shrink-0">
        <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wide">Flags</p>
        <p className="text-sm font-black text-slate-200">{violations.length}</p>
      </div>
    </div>
  );
}
