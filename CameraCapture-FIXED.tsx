/**
 * Fixed Camera Capture Component for React/Next.js
 * 
 * This is a drop-in replacement for your camera component
 * with proper error handling and fallback strategies
 */

'use client'; // For Next.js 13+ App Router

import { useState, useRef, useEffect } from 'react';

interface CameraError {
  message: string;
  type: 'error' | 'warning' | 'info';
}

export default function CameraCapture() {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<CameraError | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('environment');
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  /**
   * Initialize camera with progressive fallback strategy
   */
  const initializeCamera = async (preferredFacingMode: 'user' | 'environment' = 'environment'): Promise<MediaStream> => {
    try {
      // Check if mediaDevices is supported
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Camera API not supported in this browser');
      }

      // Check available devices
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoDevices = devices.filter(device => device.kind === 'videoinput');
      
      if (videoDevices.length === 0) {
        throw new Error('No camera devices found on this device');
      }

      console.log(`Found ${videoDevices.length} camera(s)`);

      let mediaStream: MediaStream | null = null;
      
      // Attempt 1: Try with preferred facing mode (IDEAL, not EXACT)
      try {
        mediaStream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: preferredFacingMode }, // ✅ Use "ideal" not "exact"
            width: { ideal: 1920, max: 1920 },
            height: { ideal: 1080, max: 1080 }
          }
        });
        console.log(`✅ Using ${preferredFacingMode} camera`);
        setFacingMode(preferredFacingMode);
      } catch (e) {
        console.warn(`${preferredFacingMode} camera not available, trying opposite:`, e);
        
        // Attempt 2: Try opposite facing mode
        const oppositeFacing = preferredFacingMode === 'environment' ? 'user' : 'environment';
        try {
          mediaStream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: oppositeFacing },
              width: { ideal: 1280, max: 1920 },
              height: { ideal: 720, max: 1080 }
            }
          });
          console.log(`✅ Using ${oppositeFacing} camera`);
          setFacingMode(oppositeFacing);
        } catch (e2) {
          console.warn('Specific facing mode not available, trying any camera:', e2);
          
          // Attempt 3: Any available camera with minimal constraints
          mediaStream = await navigator.mediaDevices.getUserMedia({
            video: true // ✅ Simplest constraint - works everywhere
          });
          console.log('✅ Using default camera');
        }
      }

      if (!mediaStream) {
        throw new Error('Failed to get camera stream');
      }

      return mediaStream;
      
    } catch (error: any) {
      console.error('❌ Camera initialization failed:', error);
      
      // Provide user-friendly error messages
      let userMessage = 'Unable to access camera. ';
      
      if (error.name === 'NotFoundError') {
        userMessage += 'No camera device found on this device.';
      } else if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
        userMessage += 'Camera permission was denied. Please allow camera access in your browser settings.';
      } else if (error.name === 'NotReadableError') {
        userMessage += 'Camera is already in use by another application.';
      } else if (error.name === 'OverconstrainedError') {
        userMessage += "Camera doesn't support the requested settings.";
      } else if (error.message) {
        userMessage += error.message;
      } else {
        userMessage += 'Please check permissions or use file upload instead.';
      }
      
      throw new Error(userMessage);
    }
  };

  /**
   * Start camera
   */
  const startCamera = async () => {
    try {
      setIsLoading(true);
      setError(null);
      setCapturedImage(null);
      
      const mediaStream = await initializeCamera(facingMode);
      setStream(mediaStream);
      
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        await videoRef.current.play();
      }
      
      setError({ message: 'Camera started successfully', type: 'info' });
      
    } catch (error: any) {
      setError({ message: error.message, type: 'error' });
      console.error('Start camera error:', error);
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Stop camera
   */
  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
      
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
      
      setError({ message: 'Camera stopped', type: 'info' });
    }
  };

  /**
   * Switch camera (front/back)
   */
  const switchCamera = async () => {
    try {
      setIsLoading(true);
      
      // Stop current stream
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
      
      // Switch facing mode
      const newFacingMode = facingMode === 'environment' ? 'user' : 'environment';
      
      // Start new stream
      const mediaStream = await initializeCamera(newFacingMode);
      setStream(mediaStream);
      
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        await videoRef.current.play();
      }
      
      setError({ message: `Switched to ${newFacingMode} camera`, type: 'info' });
      
    } catch (error: any) {
      setError({ message: `Could not switch camera: ${error.message}`, type: 'error' });
      console.error('Switch camera error:', error);
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Capture photo from video stream
   */
  const capturePhoto = () => {
    if (!videoRef.current || !canvasRef.current) return;
    
    const video = videoRef.current;
    const canvas = canvasRef.current;
    
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(video, 0, 0);
      const imageDataUrl = canvas.toDataURL('image/jpeg', 0.9);
      setCapturedImage(imageDataUrl);
      
      setError({ message: 'Photo captured successfully!', type: 'info' });
      
      // You can now send this image to your API
      // uploadImage(imageDataUrl);
    }
  };

  /**
   * Cleanup on unmount
   */
  useEffect(() => {
    return () => {
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, [stream]);

  return (
    <div className="camera-capture-container">
      <div className="camera-header">
        <h2>📷 Capture or Upload Plant Image</h2>
        <p>Upload or capture plant images for instant disease analysis</p>
      </div>

      {/* Error/Info Messages */}
      {error && (
        <div className={`alert alert-${error.type}`}>
          {error.message}
        </div>
      )}

      {/* Video Preview */}
      {stream && (
        <div className="video-container">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="camera-video"
          />
        </div>
      )}

      {/* Captured Image */}
      {capturedImage && (
        <div className="captured-image-container">
          <h3>Captured Image:</h3>
          <img src={capturedImage} alt="Captured" className="captured-image" />
        </div>
      )}

      {/* Hidden Canvas for Capture */}
      <canvas ref={canvasRef} style={{ display: 'none' }} />

      {/* Control Buttons */}
      <div className="button-group">
        {!stream ? (
          <button
            onClick={startCamera}
            disabled={isLoading}
            className="btn btn-primary"
          >
            {isLoading ? '⏳ Loading...' : '📷 Use Camera'}
          </button>
        ) : (
          <>
            <button
              onClick={capturePhoto}
              disabled={isLoading}
              className="btn btn-success"
            >
              📸 Capture Photo
            </button>
            <button
              onClick={switchCamera}
              disabled={isLoading}
              className="btn btn-secondary"
            >
              🔄 Switch Camera
            </button>
            <button
              onClick={stopCamera}
              disabled={isLoading}
              className="btn btn-danger"
            >
              ⏹️ Stop Camera
            </button>
          </>
        )}
        
        <button className="btn btn-outline">
          📁 Upload File
        </button>
      </div>

      <style jsx>{`
        .camera-capture-container {
          max-width: 600px;
          margin: 0 auto;
          padding: 20px;
        }

        .camera-header {
          text-align: center;
          margin-bottom: 20px;
        }

        .camera-header h2 {
          font-size: 24px;
          color: #1f2937;
          margin-bottom: 8px;
        }

        .camera-header p {
          font-size: 14px;
          color: #6b7280;
        }

        .alert {
          padding: 12px 16px;
          border-radius: 8px;
          margin-bottom: 16px;
          font-size: 14px;
        }

        .alert-error {
          background-color: #fee2e2;
          color: #991b1b;
          border: 1px solid #fecaca;
        }

        .alert-info {
          background-color: #dbeafe;
          color: #1e40af;
          border: 1px solid #bfdbfe;
        }

        .video-container {
          position: relative;
          background: #000;
          border-radius: 12px;
          overflow: hidden;
          margin-bottom: 16px;
        }

        .camera-video {
          width: 100%;
          height: auto;
          display: block;
        }

        .captured-image-container {
          margin-bottom: 16px;
        }

        .captured-image-container h3 {
          font-size: 16px;
          margin-bottom: 8px;
          color: #1f2937;
        }

        .captured-image {
          width: 100%;
          border-radius: 12px;
          border: 2px solid #10b981;
        }

        .button-group {
          display: flex;
          gap: 10px;
          flex-wrap: wrap;
        }

        .btn {
          flex: 1;
          min-width: 140px;
          padding: 12px 20px;
          border: none;
          border-radius: 8px;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s;
        }

        .btn:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .btn-primary {
          background: linear-gradient(135deg, #10b981 0%, #059669 100%);
          color: white;
        }

        .btn-primary:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(16, 185, 129, 0.3);
        }

        .btn-success {
          background: #10b981;
          color: white;
        }

        .btn-success:hover:not(:disabled) {
          background: #059669;
        }

        .btn-secondary {
          background: #f3f4f6;
          color: #374151;
        }

        .btn-secondary:hover:not(:disabled) {
          background: #e5e7eb;
        }

        .btn-danger {
          background: #ef4444;
          color: white;
        }

        .btn-danger:hover:not(:disabled) {
          background: #dc2626;
        }

        .btn-outline {
          background: white;
          color: #10b981;
          border: 2px solid #10b981;
        }

        .btn-outline:hover:not(:disabled) {
          background: #f0fdf4;
        }
      `}</style>
    </div>
  );
}
