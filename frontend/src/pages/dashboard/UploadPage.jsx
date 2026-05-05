import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ref as storageRef, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { FiCamera, FiCloudRain, FiImage, FiMic, FiShield, FiSun, FiTrash2 } from 'react-icons/fi';
import { storage, db } from '../../services/firebase';
import { useAuth } from '../../context/AuthContext';
import { predictFromFile } from '../../services/api';
import { useSpeech } from '../../hooks/useSpeech';
import { compressImage } from '../../utils/imageCompression';
import toast from 'react-hot-toast';
import './UploadPage.css';

const INFO_CARDS = [
  { label: 'Temperature', value: '28 C', icon: FiSun, tone: 'sun' },
  { label: 'Humidity', value: '64%', icon: FiCloudRain, tone: 'blue' },
  { label: 'Rain chance', value: '32%', icon: FiCloudRain, tone: 'mint' },
  { label: 'Disease risk', value: 'Low', icon: FiShield, tone: 'green' },
];

export default function UploadPage() {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const [caption, setCaption] = useState('');
  const [location, setLocation] = useState('');
  const [tags, setTags] = useState('');
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('');

  const { transcript, isListening, startListening, stopListening, supported: speechSupported } = useSpeech();
  if (transcript && transcript !== caption) setCaption(transcript);

  const handleFile = async (selectedFile) => {
    if (!selectedFile || !selectedFile.type.startsWith('image/')) {
      toast.error('Please select an image file');
      return;
    }

    const compressedFile = await compressImage(selectedFile, 512, 0.7);
    setFile(compressedFile);
    setPreview(URL.createObjectURL(compressedFile));
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setDragOver(false);
    handleFile(event.dataTransfer.files[0]);
  };

  const handleScan = async () => {
    if (!file) {
      toast.error('Please select an image first');
      return;
    }

    setUploading(true);
    setProgress(0);

    try {
      setStatus('Running AI analysis...');
      setProgress(20);
      const prediction = await predictFromFile(file);
      setProgress(50);

      const firebaseConfigured =
        import.meta.env.VITE_FIREBASE_API_KEY &&
        import.meta.env.VITE_FIREBASE_API_KEY !== 'your_firebase_api_key';

      let downloadURL = null;

      if (firebaseConfigured && !currentUser.uid.startsWith('mock-')) {
        try {
          setStatus('Uploading to cloud...');
          const path = `crops/${currentUser.uid}/${Date.now()}_${file.name}`;
          const sRef = storageRef(storage, path);
          const task = uploadBytesResumable(sRef, file);

          await Promise.race([
            new Promise((resolve, reject) => {
              task.on(
                'state_changed',
                (snap) => setProgress(50 + Math.round((snap.bytesTransferred / snap.totalBytes) * 30)),
                reject,
                resolve
              );
            }),
            new Promise((_, reject) => setTimeout(() => reject(new Error('Firebase Storage timeout')), 10000))
          ]);

          downloadURL = await getDownloadURL(task.snapshot.ref);
          setProgress(85);

          setStatus('Saving scan history...');
          await addDoc(collection(db, 'scans'), {
            userId: currentUser.uid,
            userName: currentUser.displayName || 'Farmer',
            mediaUrl: downloadURL,
            disease: prediction.disease,
            severity: prediction.severity,
            confidence: prediction.confidence,
            createdAt: serverTimestamp(),
          });
        } catch (fbError) {
          console.warn('Firebase scan save skipped or failed:', fbError.message);
        }
      }

      setProgress(100);
      setStatus('Done!');
      toast.success('Scan complete!');

      navigate('/dashboard/result', {
        state: { prediction, imageUrl: downloadURL || preview, fileName: file.name },
      });
    } catch (err) {
      toast.error(err.message || 'Upload failed. Make sure the backend is running.');
      setStatus('');
      setProgress(0);
    } finally {
      setUploading(false);
    }
  };

  const resetImage = () => {
    setFile(null);
    setPreview(null);
    setProgress(0);
    setStatus('');
  };

  return (
    <div className="upload-page">
      <section
        className={`scan-card ${dragOver ? 'drag-over' : ''}`}
        onDragOver={(event) => {
          event.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={(event) => handleFile(event.target.files[0])}
          className="scan-file-input"
          id="crop-image-input"
        />

        {preview ? (
          <div className="scan-preview">
            <img src={preview} alt="Crop preview" className="scan-preview-img" />
            <button className="scan-remove-btn" onClick={resetImage} type="button" aria-label="Remove image">
              <FiTrash2 aria-hidden="true" />
            </button>
          </div>
        ) : (
          <div className="scan-empty">
            <FiCamera aria-hidden="true" />
          </div>
        )}

        <button
          id="scan-btn"
          className="scan-circle-btn"
          onClick={preview ? handleScan : () => fileInputRef.current?.click()}
          disabled={uploading}
          type="button"
          aria-label={preview ? 'Run AI scan on uploaded image' : 'Open camera to scan crop'}
        >
          {uploading ? <span className="spinner scan-spinner" /> : <FiCamera aria-hidden="true" />}
          <span>{uploading ? status : 'Tap to Scan'}</span>
        </button>

        <button
          className="gallery-btn"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          type="button"
        >
          <FiImage aria-hidden="true" />
          Upload from gallery
        </button>

        {uploading && (
          <div className="scan-progress" aria-live="polite">
            <div className="scan-progress-label">
              <span>{status}</span>
              <span>{progress}%</span>
            </div>
            <div className="scan-progress-track">
              <div className="scan-progress-fill" style={{ width: `${progress}%` }} />
            </div>
          </div>
        )}
      </section>

      <section className="info-grid" aria-label="Farm conditions">
        {INFO_CARDS.map((item) => {
          const Icon = item.icon;
          return (
            <article key={item.label} className={`info-card ${item.tone}`}>
              <div className="info-card-icon">
                <Icon aria-hidden="true" />
              </div>
              <div>
                <div className="info-card-value">{item.value}</div>
                <div className="info-card-label">{item.label}</div>
              </div>
            </article>
          );
        })}
      </section>

      <section className="analysis-card">
        <div className="analysis-card-icon">
          <FiShield aria-hidden="true" />
        </div>
        <div>
          <h2>AI Analysis</h2>
          <p>{preview ? 'Image ready. Tap scan button to detect plant disease.' : 'Tap scan button to detect plant disease'}</p>
        </div>
      </section>

      <section className="upload-details-card">
        <div className="upload-field">
          <label className="upload-field-label" htmlFor="upload-caption">
            Caption <span>(optional)</span>
          </label>
          <div className="voice-row">
            <textarea
              id="upload-caption"
              className="upload-input"
              rows={2}
              placeholder="Describe what you see or use voice input"
              value={caption}
              onChange={(event) => setCaption(event.target.value)}
            />
            {speechSupported && (
              <button
                className={`voice-btn ${isListening ? 'listening' : ''}`}
                onClick={isListening ? stopListening : startListening}
                aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
                id="voice-input-btn"
                title="Voice input"
                type="button"
              >
                <FiMic aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <div className="upload-field">
          <label className="upload-field-label" htmlFor="upload-location">Location</label>
          <input
            id="upload-location"
            type="text"
            className="upload-input"
            placeholder="e.g. Nashik, Maharashtra"
            value={location}
            onChange={(event) => setLocation(event.target.value)}
          />
        </div>

        <div className="upload-field">
          <label className="upload-field-label" htmlFor="upload-tags">Tags</label>
          <input
            id="upload-tags"
            type="text"
            className="upload-input"
            placeholder="e.g. tomato, blight, organic"
            value={tags}
            onChange={(event) => setTags(event.target.value)}
          />
        </div>
      </section>

      <section className="upload-tips">
        <div className="upload-tips-title">Tips for best results</div>
        <ul>
          <li>Photograph only the affected leaf or plant part</li>
          <li>Use good natural lighting and avoid harsh shadows</li>
          <li>Keep the camera steady and close to the leaf</li>
        </ul>
      </section>
    </div>
  );
}
