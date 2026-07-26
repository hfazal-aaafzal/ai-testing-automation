import { useState, useEffect, useRef } from 'react';

export function useAIProctor(isAttempting, isMetadataSubmitted, onTimeout) {
  const [proctorLogs, setProctorLogs] = useState([]);
  const proctorLogsEndRef = useRef(null);

  const addProctorLog = (message, severity = 'warning') => {
    const timestamp = new Date().toLocaleTimeString();
    setProctorLogs((prev) => [
      ...prev,
      { id: Date.now() + Math.random(), timestamp, message, severity }
    ]);
  };

  // Scroll to bottom of proctor logs console automatically
  useEffect(() => {
    if (proctorLogsEndRef.current) {
      proctorLogsEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [proctorLogs]);

  // Handle entering/exiting full screen programmatically
  const enterFullScreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        addProctorLog("System forced full-screen window boundary initialization.", "info");
      }
    } catch (err) {
      addProctorLog("Browser restricted programmatic full-screen override constraint access.", "warning");
    }
  };

  const exitFullScreen = async () => {
    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen();
      } catch (err) {
        // Already handling exit gracefully
      }
    }
  };

  // Fullscreen, tab activity, and keystroke listeners
  useEffect(() => {
    if (!isAttempting || !isMetadataSubmitted) return;

    // Trigger full screen instantly when metadata matches
    enterFullScreen();

    const handleVisibilityChange = () => {
      if (document.hidden) {
        addProctorLog("🚨 Tab Switch Detected! Candidate moved focal framework out of scope.", "danger");
      }
    };

    const handleWindowBlur = () => {
      addProctorLog("⚠️ Window Out-of-Focus alert! Secondary app interaction detected.", "warning");
    };

    const handleWindowResize = () => {
      addProctorLog("📐 Window dimensions adjusted. Possible side-by-side browser configuration.", "warning");
    };

    const handleKeyDownCapture = (e) => {
      // Intercept key combinations: F12, Ctrl+Shift+I (DevTools), Copy/Paste behaviors
      if (
        e.key === 'F12' || 
        (e.ctrlKey && e.shiftKey && e.key === 'I') || 
        (e.ctrlKey && (e.key === 'c' || e.key === 'v' || e.key === 'C' || e.key === 'V'))
      ) {
        e.preventDefault();
        addProctorLog(`🚫 Restricted system keystroke shortcut blocked: [${e.key}]`, "danger");
      }
    };

    const handleContextMenuCapture = (e) => {
      e.preventDefault();
      addProctorLog("🚫 Secondary cursor right-click menu prompt access blocked.", "warning");
    };

    // Listeners assignment
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('resize', handleWindowResize);
    window.addEventListener('keydown', handleKeyDownCapture);
    window.addEventListener('contextmenu', handleContextMenuCapture);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('resize', handleWindowResize);
      window.removeEventListener('keydown', handleKeyDownCapture);
      window.removeEventListener('contextmenu', handleContextMenuCapture);
    };
  }, [isAttempting, isMetadataSubmitted]);

  return {
    proctorLogs,
    proctorLogsEndRef,
    addProctorLog,
    exitFullScreen,
    enterFullScreen
  };
}