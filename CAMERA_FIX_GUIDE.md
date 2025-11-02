# Camera Fix Guide for AI Plant Disease Detector

## Problem Identified
**Error:** `NotFoundError: Requested device not found`
**User Message:** "Unable to access camera. Please check permissions or use file upload instead."

## Root Cause
The camera access is failing because the code is likely using overly restrictive constraints when calling `navigator.mediaDevices.getUserMedia()`. This commonly happens when:

1. **Specific device constraints** - Code requests a specific camera that doesn't exist
2. **Invalid facingMode** - Requesting "environment" camera on desktop or vice versa
3. **Unsupported resolution** - Requesting a resolution the camera doesn't support
4. **Missing fallback** - No graceful degradation when ideal constraints fail

## Solution

### Current Code (Problematic)
```javascript
// ❌ This is likely what's causing the issue
const stream = await navigator.mediaDevices.getUserMedia({
  video: {
    facingMode: { exact: "environment" }, // Too restrictive!
    width: { exact: 1920 },
    height: { exact: 1080 }
  }
});
```

### Fixed Code (Recommended)
```javascript
// ✅ Better approach with fallback
async function getCameraStream() {
  try {
    // Try with ideal constraints first
    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: "environment", // Use "ideal" not "exact"
        width: { ideal: 1920 },
        height: { ideal: 1080 }
      }
    });
    return stream;
  } catch (error) {
    console.warn("Failed with environment camera, trying default:", error);
    
    // Fallback to any available camera
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true // Simplest constraint - any camera
      });
      return stream;
    } catch (fallbackError) {
      console.error("Camera access failed:", fallbackError);
      throw fallbackError;
    }
  }
}
```

### Complete Implementation with Error Handling
```javascript
async function initializeCamera() {
  try {
    // Check if mediaDevices is supported
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error("Camera API not supported in this browser");
    }

    // Check available devices first
    const devices = await navigator.mediaDevices.enumerateDevices();
    const videoDevices = devices.filter(device => device.kind === 'videoinput');
    
    if (videoDevices.length === 0) {
      throw new Error("No camera devices found");
    }

    console.log(`Found ${videoDevices.length} camera(s)`);

    // Try to get camera stream with progressive fallback
    let stream = null;
    
    // Attempt 1: Try environment camera (back camera on mobile)
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1920, max: 1920 },
          height: { ideal: 1080, max: 1080 }
        }
      });
      console.log("Using environment camera");
    } catch (e) {
      console.warn("Environment camera not available, trying user camera");
      
      // Attempt 2: Try user camera (front camera)
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "user" },
            width: { ideal: 1280, max: 1920 },
            height: { ideal: 720, max: 1080 }
          }
        });
        console.log("Using user camera");
      } catch (e2) {
        console.warn("User camera not available, trying any camera");
        
        // Attempt 3: Any available camera with minimal constraints
        stream = await navigator.mediaDevices.getUserMedia({
          video: true
        });
        console.log("Using default camera");
      }
    }

    return stream;
    
  } catch (error) {
    console.error("Camera initialization failed:", error);
    
    // Provide user-friendly error messages
    let userMessage = "Unable to access camera. ";
    
    if (error.name === "NotFoundError") {
      userMessage += "No camera device found on this device.";
    } else if (error.name === "NotAllowedError" || error.name === "PermissionDeniedError") {
      userMessage += "Camera permission was denied. Please allow camera access in your browser settings.";
    } else if (error.name === "NotReadableError") {
      userMessage += "Camera is already in use by another application.";
    } else if (error.name === "OverconstrainedError") {
      userMessage += "Camera doesn't support the requested settings.";
    } else {
      userMessage += "Please check permissions or use file upload instead.";
    }
    
    throw new Error(userMessage);
  }
}

// Usage in your component
async function handleCameraClick() {
  try {
    const stream = await initializeCamera();
    
    // Attach stream to video element
    const videoElement = document.getElementById('camera-preview');
    if (videoElement) {
      videoElement.srcObject = stream;
      await videoElement.play();
    }
    
    // Show success message
    console.log("Camera started successfully");
    
  } catch (error) {
    // Show error to user
    alert(error.message);
    console.error("Camera error:", error);
  }
}
```

## Where to Apply the Fix

Since this is a React/Next.js application, look for:

1. **Component file** - Likely named something like:
   - `CameraCapture.tsx` or `CameraCapture.jsx`
   - `ImageUpload.tsx` or `ImageUpload.jsx`
   - `PlantScanner.tsx` or `PlantScanner.jsx`
   - Or in `app/page.tsx` if it's in the main page

2. **Search for** these patterns in your codebase:
   ```bash
   grep -r "getUserMedia" src/
   grep -r "facingMode" src/
   grep -r "Use Camera" src/
   ```

3. **Common locations** in Next.js projects:
   - `src/app/page.tsx`
   - `src/components/CameraCapture.tsx`
   - `src/app/components/`
   - `app/page.tsx`

## Testing the Fix

After applying the fix:

1. **Test on Desktop** - Should use any available webcam
2. **Test on Mobile** - Should prefer back camera but fallback to front
3. **Test without camera** - Should show appropriate error message
4. **Test with denied permissions** - Should show permission error

## Additional Improvements

### Add Camera Switch Button
```javascript
async function switchCamera(currentFacingMode) {
  const newFacingMode = currentFacingMode === "user" ? "environment" : "user";
  
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: newFacingMode } }
    });
    return { stream, facingMode: newFacingMode };
  } catch (error) {
    console.warn("Cannot switch camera:", error);
    return null;
  }
}
```

### Check Camera Availability Before Showing Button
```javascript
async function checkCameraAvailability() {
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    const hasCamera = devices.some(device => device.kind === 'videoinput');
    return hasCamera;
  } catch (error) {
    console.error("Cannot check camera availability:", error);
    return false;
  }
}

// Use this to conditionally show the "Use Camera" button
const hasCameraDevice = await checkCameraAvailability();
if (!hasCameraDevice) {
  // Hide camera button or show warning
}
```

## Quick Fix Summary

**Replace this:**
```javascript
facingMode: { exact: "environment" }
```

**With this:**
```javascript
facingMode: { ideal: "environment" }
```

Or even simpler, just use:
```javascript
video: true
```

This will work on any device with any camera!
