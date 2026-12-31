import { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Camera, CameraOff, ScanLine, Upload } from 'lucide-react';
import Button from './Button';

export default function QrScannerPanel({ onDetected, busy = false }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const timerRef = useRef(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [manualInput, setManualInput] = useState('');
  const [scanHint, setScanHint] = useState('');

  const stopCamera = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => () => stopCamera(), [stopCamera]);

  const handleDecodedValue = useCallback(
    (rawValue) => {
      if (!rawValue || typeof rawValue !== 'string') return;
      const trimmed = rawValue.trim();
      if (!trimmed) return;
      setManualInput(trimmed);
      setScanHint('QR code detected! Verifying handover token...');
      stopCamera();
      onDetected(trimmed);
    },
    [onDetected, stopCamera]
  );

  const startCamera = async () => {
    setCameraError('');
    setScanHint('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(
        'Camera API is unavailable in this browser or non-HTTPS context. Use QR image upload or manual token input below.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);

      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 50);

      const hasBarcodeDetector = typeof window !== 'undefined' && 'BarcodeDetector' in window;
      const detector = hasBarcodeDetector
        ? new window.BarcodeDetector({ formats: ['qr_code'] })
        : null;

      timerRef.current = setInterval(async () => {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (!video || !canvas || video.readyState < 2) return;

        try {
          if (detector) {
            const barcodes = await detector.detect(video);
            if (barcodes?.length > 0 && barcodes[0].rawValue) {
              handleDecodedValue(barcodes[0].rawValue);
              return;
            }
          }

          const width = video.videoWidth || 320;
          const height = video.videoHeight || 240;
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) return;
          ctx.drawImage(video, 0, 0, width, height);
          const imageData = ctx.getImageData(0, 0, width, height);
          const decoded = jsQR(imageData.data, width, height);
          if (decoded?.data) {
            handleDecodedValue(decoded.data);
          }
        } catch {
          // Ignore transient frame read errors
        }
      }, 300);
    } catch (err) {
      stopCamera();
      setCameraError(
        err?.message || 'Unable to access camera. Use image upload or manual payload verification.'
      );
    }
  };

  const handleImageFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCameraError('');
    setScanHint('');

    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      try {
        const canvas = canvasRef.current || document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, img.width, img.height);
        const decoded = jsQR(imageData.data, img.width, img.height);
        if (decoded?.data) {
          handleDecodedValue(decoded.data);
        } else {
          setCameraError('Could not detect a valid QR code in the uploaded image.');
        }
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setCameraError('Failed to load the selected image.');
    };
    img.src = objectUrl;
  };

  const handleManualSubmit = (e) => {
    e.preventDefault();
    if (!manualInput.trim()) {
      setCameraError('Paste a scanned QR payload JSON or token string first.');
      return;
    }
    setCameraError('');
    onDetected(manualInput.trim());
  };

  return (
    <div className="card card-body" style={{ display: 'grid', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <ScanLine size={18} color="var(--accent)" />
          <h2 className="equipment-title">QR Handover Scanner</h2>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {!cameraActive ? (
            <Button type="button" variant="primary" size="sm" onClick={startCamera} disabled={busy}>
              <Camera size={14} />
              <span>Start Camera Scan</span>
            </Button>
          ) : (
            <Button type="button" variant="danger" size="sm" onClick={stopCamera}>
              <CameraOff size={14} />
              <span>Stop Camera</span>
            </Button>
          )}
          <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer' }}>
            <Upload size={14} />
            <span>Scan QR Image</span>
            <input
              type="file"
              accept="image/*"
              onChange={handleImageFile}
              style={{ display: 'none' }}
            />
          </label>
        </div>
      </div>

      {cameraError && <div className="alert alert-warning" style={{ marginBottom: 0 }}>{cameraError}</div>}
      {scanHint && <div className="alert alert-info" style={{ marginBottom: 0 }}>{scanHint}</div>}

      {cameraActive && (
        <div className="qr-video-frame">
          <video ref={videoRef} playsInline muted style={{ width: '100%', maxHeight: 280, borderRadius: 8 }} />
        </div>
      )}

      <canvas ref={canvasRef} style={{ display: 'none' }} />

      <form onSubmit={handleManualSubmit} style={{ display: 'grid', gap: 10 }}>
        <label htmlFor="manual-qr-input" className="form-label" style={{ marginBottom: 0 }}>
          Manual Verification Fallback (Paste QR Payload)
        </label>
        <textarea
          id="manual-qr-input"
          className="form-control font-mono"
          rows={3}
          placeholder='{"v":1,"type":"RENTRELAY_HANDOVER","bookingId":"...","token":"..."}'
          value={manualInput}
          onChange={(e) => setManualInput(e.target.value)}
        />
        <div>
          <Button type="submit" variant="outline" size="sm" loading={busy}>
            Verify QR Payload
          </Button>
        </div>
      </form>
    </div>
  );
}
